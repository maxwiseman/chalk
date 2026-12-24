# Stage authoring comparison

December 24, 2026 · [Private comparison class](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-sol) · [Original results and prompts](model-comparison.md)

**Keep Sol as the default.** It completed both prompts in both reruns. Flash is worth trying on a single lesson if a teacher can wait and check the result. With a longer window, Flash saved fractions and the second science lesson. Its first science lesson with the 3D experiment was missing. GLM 5.3 and DeepSeek delivered no saved lessons in either rerun.

The two new batches used the original prompts, model IDs and synthetic Tennessee fifth-grade setting. Each used fresh chats on the production site. The second batch gave each Stage writer 14 minutes, removed a duplicate build instruction, requested previews of every slide after edits and discouraged automatic restarts. Timings include the entire planning turn. Each prompt is one observation per model and configuration, so these results cannot isolate the effect of any individual change.

## What changed in the pictures

Nine of ten original programs used both colors of the starter gradient. None of the eight saved rerun programs used that pair. The new starter only supplies navigation. The author can browse six Stage exports, read their Blood source, and inspect its own classroom renders.

- [Sol science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-sol) uses a purple and orange 3D lab and a green field notebook. Drop, simultaneous touchdown and reset worked in Chrome. All six slides were previewed. The independent review did not finish.
- [Sol fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-sol-frac) uses aligned strips. Splitting both halves keeps the shaded boundary fixed. It also checks transfer to thirds.
- [Flash fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-glmf-frac) connects the bar and number line. On slide 4 the cut marks subdivide the shaded portions, leaving the total number of equal parts hard to count. Show cuts across each whole before teaching.
- [Flash paper drop](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-glmf) includes a prediction and a width slider. Slide 4 overstates the gravity claim. For the same sheet in the same location, weight is unchanged by reshaping. Objects of different mass can have different weights. One secondary button has poor contrast.

## Reading the measurements

The lesson count measures saved drafts. Attempts count calls to the drafting workflow, including automatic retries. Slide coverage counts the final compiled version returned through the preview tool. A partial check of an earlier version does not carry forward. A preview does not establish factual correctness. All saved rerun slides also opened in an independent Chrome pass.

Gateway usage sums session-linked `billedCost` values including child requests. The candidate models used Token Pass. These figures measure reported usage and do not establish incremental cash charges. Sol reported zero on these sessions. GLM 5.3 uses separate Flash calls for screenshot descriptions. The totals exclude those calls where they could not be attributed by session, plus Sandbox, hosting and subscription costs.

For the completed fractions task at the longer window, repricing the recorded tokens at the [Gateway catalog](https://ai-gateway.vercel.sh/v1/models) rates captured for the experiment gives approximately $0.125 for Flash versus $0.447 for Sol. This estimate accounts for fresh input, cache reads and writes, and output including reasoning. It is a standard-price estimate, independent of provider discounts and pass usage.

## 14 minutes per draft

| Chat | Elapsed | Attempts | Lessons | Slides previewed | Questions | Calls | Gateway usage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [GPT-6.2 Sol · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-sol) | 7m 12s | 1 | 2/2 | 6/6 | 7 | 36 | $0.00000 |
| [GPT-6.2 Sol · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-sol-frac) | 6m 23s | 1 | 1/1 | 4/4 | 3 | 24 | $0.00000 |
| [GLM 5.3 · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-glm) | 14m 16s | 1 | 0/2 | — | 0 | 76 | $0.07865 |
| [GLM 5.3 · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-glm-frac) | 14m 9s | 1 | 0/1 | — | 0 | 45 | $0.04121 |
| [GLM 5.3 Flash · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-glmf) | 16m 52s | 1 | 1/2 | 5/5 | 6 | 98 | $0.05136 |
| [GLM 5.3 Flash · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-glmf-frac) | 12m 37s | 1 | 1/1 | 6/6 | 4 | 59 | $0.02504 |
| [DeepSeek V4.1 Flash 1214 · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-deep) | 14m 21s | 1 | 0/2 | — | 0 | 77 | $0.01448 |
| [DeepSeek V4.1 Flash 1214 · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=stage-deep-frac) | 13m 56s | 1 | 0/1 | — | 0 | 48 | $0.00775 |

5 decks, 21 of 21 slides previewed, 0 old gradient pairs, $0.21849 in session-linked usage.

## 7 minutes per draft

| Chat | Elapsed | Attempts | Lessons | Slides previewed | Questions | Calls | Gateway usage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [GPT-6.2 Sol · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-sol) | 7m 47s | 1 | 2/2 | 4/6 | 6 | 49 | $0.00000 |
| [GPT-6.2 Sol · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-sol-frac) | 6m 45s | 1 | 1/1 | 1/3 | 3 | 29 | $0.00000 |
| [GLM 5.3 · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-glm) | 14m 16s | 2 | 0/2 | — | 0 | 124 | $0.16036 |
| [GLM 5.3 · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-glm-frac) | 7m 10s | 1 | 0/1 | — | 0 | 27 | $0.02089 |
| [GLM 5.3 Flash · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-glmf) | 21m 33s | 3 | 0/2 | — | 0 | 153 | $0.06586 |
| [GLM 5.3 Flash · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-glmf-frac) | 14m 18s | 2 | 0/1 | — | 0 | 48 | $0.01990 |
| [DeepSeek V4.1 Flash 1214 · Science](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-deep) | 14m 25s | 2 | 0/2 | — | 0 | 68 | $0.01271 |
| [DeepSeek V4.1 Flash 1214 · Fractions](https://chalk.maxw.app/?class=cls-stage-comparison&chat=short-deep-frac) | 14m 19s | 2 | 0/1 | — | 0 | 48 | $0.01013 |

3 decks, 5 of 9 slides previewed, 0 old gradient pairs, $0.28985 in session-linked usage.
