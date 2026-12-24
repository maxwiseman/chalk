# Chalk model comparison

December 24, 2026 · Production AI Gateway and Vercel Sandbox · Synthetic grade 5 classes in Tennessee

**Keep GPT-6.2 Sol as the default.** GLM 5.3 is the first Token Pass model I would try for routine drafts. It completed both assignments, including a working 3D experiment. Check the science and the printable copy before teaching. Flash used less of the pass, but its turnaround and materials were less consistent.

## Results

The science prompt requested two lessons, the fractions prompt one. Times run from the first Eve event to the end of the teacher-facing turn, including review, revisions and automatic retries. The entries below link to the private comparison chats and require the owner's Chalk account.

| Model | Science | Fractions | Gateway usage for both | Estimated standard cost for both |
| --- | --- | --- | ---: | ---: |
| GPT-6.2 Sol | [2 lessons, 3m 27s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-sol) | [1 lesson, 3m 38s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-sol-frac) | $0.0000 | $0.6634 |
| GLM 5.3 | [2 lessons, 4m 16s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-glm) | [1 lesson, 2m 26s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-glm-frac) | $0.0431 | $0.7357 |
| GLM 5.3 Flash | [2 lessons, 10m 25s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-glmf) | [1 lesson, 8m 47s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-glmf-frac) | $0.0181 | $0.0904 |
| DeepSeek V4.1 Flash 1214 | [Day 2 only, 9m 35s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-deep) | [Outline only, 10m 15s](https://chalk.maxw.app/?class=cls-model-comparison&chat=cmp-deep-frac) | $0.0220 | $0.3659 |

### What to look for

- **Sol** used same-sized balls to isolate mass. Drop and reset worked. Its fractions slides progress from prediction to splitting equal bars, transfer to thirds, and independent work. Both reviews completed.
- **GLM 5.3** produced a working drop and reset, a useful paper diagram and an interactive fraction multiplier. The science review missed a misleading caption on slide 2. At a given location in a vacuum, both masses have the same gravitational acceleration. The heavier ball experiences a greater gravitational force. Some labels were clipped. Fractions question 1 used bracketed placeholders for the bars students were meant to shade.
- **Flash** delivered both science lessons, but review timed out. Its simulation showed the balls falling, then they disappeared below the floor. It also tried to reopen the project before the browser had synced. The fractions review finished, but question 5 repeated question 1 with an unrelated key.
- **DeepSeek** produced a clear paper-drag diagram for the second day. The first day missed the drafting deadline. Neither attempt on fractions produced a saved lesson. Its lower usage buys less completed work here.

Chalk now checks for repeated prompts and visual placeholders during drafting and after revision, flags them in the teacher worksheet view, and asks the reviewer to check captions against the underlying mechanism. The originating Eve session can reopen a pending deck before browser sync. The saved comparisons preserve the original responses and materials.

### How to read usage

Gateway request records were filtered to each production session and first teacher turn. Across all six candidate turns the observed provider was `token-pass`. The dollar figures under Gateway usage sum the reported `billedCost`, including calls from children. For pass models these measure allowance usage. They do not establish extra cash charged to the account. Gateway recorded zero for the two Sol turns. That observation cannot establish future pricing or realized savings.

The standard estimates reprice those same tokens using the [Gateway catalog](https://ai-gateway.vercel.sh/v1/models) at test time. Prices vary by route. The estimates exclude subscription fees, Sandbox compute, hosting and storage. Normal OIDC routing can use Gateway credits once the shared pass runs out. Token Pass uses its own list prices and multipliers. [Vercel Token Pass](https://vercel.com/docs/ai-gateway/token-pass)

| Run | Calls | Fresh input | Cache reads | Cache writes | Output incl. reasoning | Gateway usage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Sol science | 32 | 96 | 375,960 | 76,905 | 17,609 | $0 |
| Sol fractions | 14 | 42 | 182,569 | 40,215 | 13,837 | $0 |
| GLM science | 32 | 64,229 | 763,456 | 0 | 79,103 | $0.031824 |
| GLM fractions | 20 | 25,184 | 282,368 | 0 | 26,379 | $0.011237 |
| Flash science | 48 | 87,571 | 776,704 | 0 | 45,114 | $0.011799 |
| Flash fractions | 27 | 60,394 | 355,712 | 0 | 23,405 | $0.006287 |
| DeepSeek science | 66 | 91,234 | 3,541,504 | 0 | 183,322 | $0.013430 |
| DeepSeek fractions | 46 | 82,013 | 1,847,808 | 0 | 112,314 | $0.008523 |

### Scope and prompts

Each model received the same two prompts without a syllabus, personal memory or selected standards. The models powered the orchestrator, daily writers and reviewer. The ten saved lessons each have three steps totaling 15 minutes, a compiled Stage deck and a worksheet. There are 35 slides and 41 question slots, including the duplicate. No lessons were published.

This small trial covers one final run per prompt and model. Sol was tested earlier during development. An earlier Sol science attempt stalled before the workflow timeout changes and was rerun. The table excludes that abandoned run and a separate follow-up slide edit. Production load, caching and workflow changes can affect time and usage. A completed review is no guarantee of factual accuracy.

**Science**

> Plan two connected 15-minute science lessons for fifth grade. Day one, predict how two balls with different masses fall without air resistance. Use a working 3D experiment where I can drop and reset the balls. Day two, investigate how a larger surface area can slow a falling object in air, using paper and a simple diagram. Keep each lesson concise with 3 steps.

**Fractions**

> Plan a short 15-minute lesson on equivalent fractions for fifth graders. Use three timed steps and show why 1/2 and 2/4 describe the same amount. Keep it clear and concise.
