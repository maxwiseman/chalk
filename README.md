# Chalk

[Chalk](https://chalk.maxw.app) is a chat-based K–12 lesson planner. Select a class, attach a syllabus, choose standards by code or keyword, then describe a lesson or a week. Each day becomes a draft the teacher can edit, approve, copy, or print. The lesson library is scoped to the current class.

## Teaching and reviewing a lesson

1. Sign in and ask for a lesson or several class meetings in one conversation. Unless explicitly omitted, every day's lesson includes an original Stage program, printable worksheet, private key and learner recap. Each lesson opens in a large dialog with **Lesson plan**, **Stage**, **Worksheet** and **Student preview** tabs. Try the [free-fall example](https://chalk.maxw.app/example) without signing in. Its edits last for the visit.
2. Review the sequence and compare its slide names and question numbers with the companion materials. Use **Answer key** to reveal worked answers inline. Choose **Discuss in chat** to return to the original conversation with that lesson and the current slide in focus. **Open projector** presents the draft in a separate window. Review a revision first, then choose **Update projector**. The student copy stays unchanged.
3. Try the draft tutor in **Student preview**. Preview responses do not count as class feedback. Open **Share** to save a date or **Publish to class** to share a snapshot. Even future-dated publications are immediately available. Publish again to replace a snapshot or unpublish to remove it.
4. Open **Classroom** for the roster, code and published lessons. Share the code privately. Anyone signed in with the code can join. Rotate it to prevent reuse and remove an enrollment to revoke access. Existing downloads remain with their recipients.
5. Students use [My lessons](https://chalk.maxw.app/student) and **Join class** for each course. Choose a day and a lesson, replay slides, ask for a hint or try the worksheet. **Word** creates an editable DOCX. **Print / PDF** opens a clean printable copy. Scratch answers are temporary and never submitted.
6. Each account has one changeable check-in per lesson. The planner refreshes aggregate signals every minute while visible and on focus. Three active members requesting practice on one lesson triggers a **Review** badge and a **Plan a review** prompt. The teacher can edit the prompt, send it and review the resulting draft. No student transcripts go into the planner.

## Classroom architecture and limits

- The database migration adds classroom codes, enrollments, lesson resources and check-ins. Authenticated ownership and enrollment are checked on the server. A dated publication is a copy of the allowlisted student fields and compiled deck. Teacher approval of a plan is distinct from publication.
- The tutor receives the selected lesson and up to three earlier published objectives from that class. It uses GPT-5.4 mini via AI Gateway with server-selected grade guidance, no tools and no planner memory access. The client sends up to eight prior turns. Chalk does not store tutor transcripts in Postgres. Model requests still go through the gateway and provider.
- This is an open-signup pilot. Enrolled accounts without a teaching classroom use the student calendar and cannot obtain teacher agent tokens while enrolled. Teachers can also join other classes. Invitation codes are bearer credentials. Check-ins are keyed by student to count a single response. Class totals in a small group can be identifying. Confirm school provisioning, consent, retention and safeguarding expectations before real student use. Automated safety checks are limited. There is no human escalation queue.
- Each Eve writer designs its daily lesson, practice and a presentation brief. A private checkpoint stores the plan and practice before coding starts. The lesson card appears when the workflow finishes. The workflow gives [fx](https://fx.sh/docs/using-fx/fx-ask) the student-safe direction, objective, timing and question prompts. Private answers and the teacher's steps are left out of that handoff. Each day gets its own folder and fx process in the chat's Vercel Sandbox. They share a VM and filesystem. The reviewer checks the compiled slides and can route fixes to the lesson writer or to fx. Existing presentations use `read_materials`, `code_stage`, `preview_stage` and the version-checked `write_materials` tool. A teacher still needs to check the live result.
- The workspace save and the material save share an Eve tool call ID and day index. Workflow retries leave existing drafts alone. Private source lives in the lesson resource. Bundles up to 512 KiB are stored inline in Neon. Larger files use private Vercel Blob and are streamed through an authenticated route. A teacher can edit a draft while students keep their published snapshot. Superseded files are removed when neither copy refers to them. Legacy raw WebAssembly decks still play. Word and printable worksheets are generated on demand from structured, allowlisted questions.
- Feedback stays within the class. Cross-class sharing and Vercel Board are disabled. A future integration should send only teacher-approved summaries to a restricted audience with explicit school policy, provenance, expiration and revocation controls.

## Compare planning models

Open a recent chat in a second tab to compare drafts. Signed-in chat links use `/?class=…&chat=…` and resolve only within the signed-in account. Browsing by itself does not write a workspace revision. A chat with its own model selection keeps it independent of the profile default.

The picker includes Kimi K3.1 Pro, GLM 5.3, GLM 5.3 Flash and DeepSeek V4.1 Flash 1214 as experimental choices. GPT-6.2 Sol remains the default. Check [the production comparison](docs/model-comparison.md) for outcomes, cost assumptions and examples of issues missed during review. [Token Pass](https://vercel.com/docs/ai-gateway/token-pass) eligibility depends on the team subscription, allowance and routing.

The lesson writers have seven minutes. Chalk requests a 60-step budget from fx and stops each coding pass after 12 minutes. Eight minutes without a file change or build attempt ends a stalled pass. Review gets two minutes and lesson revisions get 150 seconds. The workflow checks the actual files even if fx exits early. A failed presentation can be repaired in a follow-up. The tool reports build, error, render and image counts and the status of each initial coding pass. Only the originating session can reopen a pending draft before the saved plan arrives. The first normal load retires the temporary copy. See the [pre-fx comparison](docs/stage-comparison.md) and [fx evaluation](docs/fx-comparison.md).

## Stage runtime

- The Stage web host in `apps/web/public/stage` runs each deck's WebAssembly without host imports in a dedicated worker. A frame watchdog stops stuck scripts. The browser draws 2D graphics, controls, layers, shaders and typeset math. The shared Bevy and Avian engine loads when a presentation needs 3D, physics or models. Use a current browser with WebAssembly, WebGL 2 and hardware acceleration for 3D. Desktop-only OS features and arbitrary native libraries are outside the web target.
- `agent/sandbox/workspace/GUIDE.md` documents the local Blood project, ABI, SDK, stable slide keys, asset paths and state preservation. The snapshot installs pinned Blood 0.0.19, Clang, LLD and the equation builder and smoke-tests the Calculus deck. The sandbox starts with networking denied. During coding, the firewall allows only AI Gateway and adds the bearer token outside the VM. fx 0.0.21 uses the teacher’s selected Gateway model and a placeholder credential. The lease is removed after the batch. Gateway, vision calls and sandbox time can incur usage charges. Projects can contain multiple Blood files, equations.tex and relative PNG, JPEG, WebP or GLB assets. Keep the frame exports and Stage metadata. The build checks at most 64 slides, 320 input files, 450 KB of source, 24 MiB of inputs and 4 MiB of compiled code. The compressed bundle limit is 26 MiB. The browser receives the program binary, layout and assets. Keep teacher notes and keys out of all presentation files.
- With an exported Stage web build available, run `node scripts/stage/sync.mjs ../presentation-tool` to sync the same engine, bindings, ABI, shader translator, SDK, package lock and math compiler. Review the adapted renderer and worker against Stage's web host before deploying. Run `node scripts/stage/check.mjs` to exercise the bundled engine against the upstream physics and live-reload tests. Rebuild the sample from a temporary copy of `tests/fixtures/freefall` using `node agent/sandbox/workspace/tools/build.mjs <temporary-project>`, then copy the resulting `stage.gz` to `apps/web/public/stage/freefall.stage`.

## Run locally

Use Bun 1.3.11 or later and a recent Node.js LTS version. Run commands from the workspace root.

1. Run `bun install`. The install hook generates Varlock types.
2. Configure `apps/web/.env` with `DATABASE_URL` for a development Neon database, `BETTER_AUTH_URL=http://localhost:3001` and a unique `BETTER_AUTH_SECRET` of at least 32 random characters. See `apps/web/.env.schema`. Keep local env files out of source control.
3. Run `bun run db:migrate` against the development database.
4. Run `bun run dev:web` and open [localhost:3001](http://localhost:3001). Without Vercel credentials the local preview uses labeled, editable templates. Sample chats are local to the preview. To run the live services, link a Vercel project and run `bun run dev:vercel` with the auth and database values available to both services and the correct development origin. Live model calls, workflows and sandbox runs can incur charges.

### Checks

```sh
bun run check-types
node --import tsx --test tests/*.test.mjs
bun run build:agent
bun run build
```

### Stage authoring and visual review

The bundled runtime, SDK, and six example programs match Stage commit `a993afc`. Run `node scripts/stage/check.mjs ../presentation-tool` to test the packed programs with Stage’s web and physics suites.

The starter supplies navigation. Each author chooses a visual approach after exploring six Stage reference decks. The sandbox contains the original Blood source, equations, assets and runnable exports. `preview_stage` accepts `gallery`, a reference name or an assigned project. It compiles local projects and returns classroom screenshots in batches of up to six slides. Provide a button label to compare two states. GLM 5.3 receives observations from a separate GLM 5.3 Flash image call, which adds Gateway usage. Other supported models get the JPEG frames directly. Preview coverage belongs to the exact compiled bundle. A changed build needs fresh screenshots before the agent can mark review complete. Coverage alone cannot guarantee a good slide.

- After changing the classroom renderer, run `node scripts/stage/pack-player.mjs`. The Linux snapshot installs Chromium, unpacks the player and renders Calculus before runtime network access is disabled.
- For local previews, run `npm ci --prefix agent/sandbox/workspace/tools/preview --ignore-scripts` and `node agent/sandbox/workspace/tools/preview/install.mjs`. Use Chrome on macOS. On Linux install the matching browser with `node agent/sandbox/workspace/tools/preview/node_modules/playwright-core/cli.js install --with-deps --only-shell chromium`.
- When Stage changes, first export its browser engine in the Stage checkout. From Chalk, run `python3 scripts/stage/refresh.py ../presentation-tool` to compile matching references in scratch space, sync the SDK and runtime, run upstream physics and live-reload checks, and regenerate the gallery. The script refuses a stale engine. Check the local player adaptations when upstream changes its browser host.
- To refresh just the library and gallery covers, run `node scripts/stage/library.mjs ../presentation-tool` with matching Stage exports in `.stage/web-<name>`. Alternatively pass a second argument for a directory containing one named subdirectory per export with its own `deck.json`. Commit only the packed references and covers. Use a fresh planning chat to pick up a new sandbox snapshot.

To compile a sample deck and run its slides through the browser ABI, install Blood 0.0.19, Clang and wasm-ld, fetch the locked packages in `agent/sandbox/workspace` with `blood pkg fetch`, then run `CHALK_TEST_BLOOD=1 node --import tsx --test tests/*.test.mjs` from the repository root. With the local player installed, set `CHALK_TEST_CHROME=1` as well to exercise 3D preview, button clicks and stale preview detection.

For a manual check, create a fourth-grade Georgia class, select mathematics and search for `4.NR.4.1`. Add a short unit outline, indicate the current unit, and request two connected lessons. Confirm that the teacher can review each day, approve one, reload and find it in the library. Switch to a Tennessee class and search for `4.NF.A.1`. Class memories should stay with the original class. Teacher memories should follow the account.

## How it works

- The Next.js app lives in `apps/web`. Its workspace uses the Base UI version of shadcn/ui in `packages/ui`. The composer sends a structured classroom snapshot with each turn. The planning model defaults to GPT-6.2 Sol. Available models are allowlisted in `agent/lib/planning.ts`.
- The theme starts from the shadcn preset `b4FW56K8Lg` (Vega, taupe, Inter and Lora). Chalk's own colours sit on top of it in `packages/ui/src/styles/globals.css`. To reapply the preset, run `bunx shadcn@latest apply --preset b4FW56K8Lg` from `apps/web`. It overwrites the shared components and the colours, so commit first.
- The Eve orchestrator uses `agent/tools/draft_lessons.ts` to give each daily writer the shared sequence, with up to five writers running concurrently. An independent reviewer checks prerequisites, pacing, examples, assessment and alignment across the set. Feedback returns to each affected writer in its original child session for one revision. The shared brief and review coordinate the writers. They do not need to message each other directly.
- The same dynamic model selector runs on the parent and children. The Stage model submenu lets each chat use a separate Token Pass model for fx. Auto follows the planning model, except that GLM 5.3 uses GLM 5.3 Flash for fx to inspect screenshots. Vercel AI Gateway handles model calls.
- Better Auth signs teachers in. The web service issues short-lived Eve credentials bound to the authenticated user and class. Anonymous production visitors can set up a class and compose a prompt. Creating an account in the same tab carries that setup into the new workspace. Account creation is open. A database counter limits each account to 15 new planning or tutor messages per five-minute window. This limits bursts and does not cap total spend.
- Neon holds the versioned workspace, approved and draft lessons, visible chat snapshots and separate memory rows. Eve handles live session replay. The two memory providers use teacher and class scopes, respectively. The teacher can inspect, edit or delete memories. Deleting a memory leaves prior chats intact. Concurrent saves with stale versions are rejected.
- Syllabus files are read in the browser. The extracted text is saved with the signed-in class and included in model requests. PDF, DOCX, TXT, CSV and Markdown files are supported up to 10 MB and 60,000 characters. PDFs require readable text, with a maximum of 100 pages. Keep personal student details out of class instructions, documents and chat.
- The [standards importer and data notes](scripts/standards/README.md) cover sources, refresh steps, pending frameworks and usage terms for all 50 states and DC. The picker downloads just the active jurisdiction. See [source credits](apps/web/public/standards/credits.txt) before redistributing or using the standards commercially.

## Deploy

The root `vercel.ts` uses `withEve` to deploy two services in one Vercel project. Eve owns `/eve/v1/*` and Next.js serves the remaining routes. Deploy from the workspace root.

Configure `DATABASE_URL`, `BETTER_AUTH_SECRET` and `_VARLOCK_ENV_KEY` as sensitive production variables. Use separate secrets from local development. Set `BETTER_AUTH_URL` to the canonical HTTPS origin. Use the project's Vercel OIDC identity for AI Gateway and Sandbox. Connect a **private** Vercel Blob store to both services with the integration-provided `BLOB_READ_WRITE_TOKEN`. Apply migrations first, check the upload with `vercel deploy --prod --dry`, then use `vercel deploy --prod`. After deployment, verify that `GET /eve/v1/health` reports ready and an anonymous `POST /eve/v1/session` returns 401.
