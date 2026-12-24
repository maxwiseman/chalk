# Chalk

[Chalk](https://chalk.maxw.app) is a chat-based K–12 lesson planner. Select a class, attach a syllabus, choose standards by code or keyword, then describe a lesson or a week. Each day becomes a draft the teacher can edit, approve, copy, or print. The lesson library is scoped to the current class.

## Run locally

Use Bun 1.3.11 or later and a recent Node.js LTS version. Run commands from the workspace root.

1. Run `bun install`. The install hook generates Varlock types.
2. Configure `apps/web/.env` with `DATABASE_URL` for a development Neon database, `BETTER_AUTH_URL=http://localhost:3001` and a unique `BETTER_AUTH_SECRET` of at least 32 random characters. See `apps/web/.env.schema`. Keep local env files out of source control.
3. Run `bun run db:migrate` against the development database.
4. Run `bun run dev:web` and open [localhost:3001](http://localhost:3001). Without Vercel credentials the local preview uses labeled, editable templates. Sample chats are local to the preview. To run the live services, link a Vercel project and run `bun run dev:vercel` with the auth and database values available to both services and the correct development origin. Live model calls, workflows and sandbox runs can incur charges.

### Checks

```sh
bun run check-types
node --import tsx --test tests/planner.test.mjs
bun run build:agent
bun run build
```

For a manual check, create a fourth-grade Georgia class, select mathematics and search for `4.NR.4.1`. Add a short unit outline, indicate the current unit, and request two connected lessons. Confirm that the teacher can review each day, approve one, reload and find it in the library. Switch to a Tennessee class and search for `4.NF.A.1`. Class memories should stay with the original class. Teacher memories should follow the account.

## How it works

- The Next.js app lives in `apps/web`. Its workspace uses the Base UI version of shadcn/ui in `packages/ui`. The composer sends a structured classroom snapshot with each turn. The planning model defaults to GPT-6.2 Sol. Available models are allowlisted in `agent/lib/planning.ts`.
- The theme starts from the shadcn preset `b4FW56K8Lg` (Vega, taupe, Inter and Lora). Chalk's own colours sit on top of it in `packages/ui/src/styles/globals.css`. To reapply the preset, run `bunx shadcn@latest apply --preset b4FW56K8Lg` from `apps/web`. It overwrites the shared components and the colours, so commit first.
- The Eve orchestrator uses `agent/tools/draft_lessons.ts` to give each daily writer the shared sequence, with up to five writers running concurrently. An independent reviewer checks prerequisites, pacing, examples, assessment and alignment across the set. Feedback returns to each affected writer in its original child session for one revision. The shared brief and review coordinate the writers. They do not need to message each other directly.
- The same dynamic model selector runs on the parent and children. The tools include a network-isolated Vercel Sandbox for checking calculations and examples. Vercel AI Gateway handles model calls.
- Better Auth signs teachers in. The web service issues short-lived Eve credentials bound to the authenticated user and class. Anonymous production visitors can set up a class and compose a prompt. Creating an account in the same tab carries that setup into the new workspace. Account creation is open. A database counter limits each account to 15 new teacher messages per five-minute window. This limits bursts and does not cap total spend.
- Neon holds the versioned workspace, approved and draft lessons, visible chat snapshots and separate memory rows. Eve handles live session replay. The two memory providers use teacher and class scopes, respectively. The teacher can inspect, edit or delete memories. Deleting a memory leaves prior chats intact. Concurrent saves with stale versions are rejected.
- Syllabus files are read in the browser. The extracted text is saved with the signed-in class and included in model requests. PDF, DOCX, TXT, CSV and Markdown files are supported up to 10 MB and 60,000 characters. PDFs require readable text, with a maximum of 100 pages. Keep personal student details out of class instructions, documents and chat.
- The [standards importer and data notes](scripts/standards/README.md) cover sources, refresh steps, pending frameworks and usage terms for all 50 states and DC. The picker downloads just the active jurisdiction. See [source credits](apps/web/public/standards/credits.txt) before redistributing or using the standards commercially.

## Deploy

The root `vercel.ts` uses `withEve` to deploy two services in one Vercel project. Eve owns `/eve/v1/*` and Next.js serves the remaining routes. Deploy from the workspace root.

Configure `DATABASE_URL`, `BETTER_AUTH_SECRET` and `_VARLOCK_ENV_KEY` as sensitive production variables. Use separate secrets from local development. Set `BETTER_AUTH_URL` to the canonical HTTPS origin. Use the project's Vercel OIDC identity for AI Gateway and Sandbox. Apply migrations first, check the upload with `vercel deploy --prod --dry`, then use `vercel deploy --prod`. After deployment, verify that `GET /eve/v1/health` reports ready and an anonymous `POST /eve/v1/session` returns 401.
