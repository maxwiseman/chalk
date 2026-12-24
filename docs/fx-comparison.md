# Teaching equivalent fractions with fx

December 24, 2026 · Fifth grade, Tennessee · [Earlier Stage runs](stage-comparison.md)

> Plan a short 15-minute lesson on equivalent fractions for fifth graders. Use three timed steps and show why 1/2 and 2/4 describe the same amount. Keep it clear and concise.

**Try GLM 5.3 Flash for planning and Kimi K3.1 Pro for Stage.** In the model menu, select Flash, then open Stage · fx and select Kimi. Keep teacher review enabled. One example per configuration gives a starting point for testing.

| Planner and fx | Elapsed | Saved slides | Questions | Outcome |
| --- | ---: | ---: | ---: | --- |
| [Flash + Kimi](https://chalk.maxw.app/?class=cls-fx-comparison&chat=fx-kimi-frac) | 11m 06s | 5 | 6 | All final slides opened by fx. Independent review timed out. |
| [GLM 5.3 + Flash](https://chalk.maxw.app/?class=cls-fx-comparison&chat=fx-glm-frac) | 9m 46s | 0 | 3 | Lesson and practice survived a failed presentation. |
| [Flash + Flash](https://chalk.maxw.app/?class=cls-fx-comparison&chat=fx-glmf-frac) | 15m 30s | 4 | 5 | The planner recovered a deck on a follow-up attempt after multiple version conflicts. |

Elapsed time covers the whole turn. The private comparisons retain the original answers. In the Flash + Kimi worksheet, question 4 needs **1** in the blank for 4/8 = ___/2. Question 2 refers to a missing number line. The first key should list 1/2, 2/4, 3/6 and 4/8. The worksheet check now flags simple incorrect missing-number keys and references to absent illustrations. It cannot check every free response.

All requested models are Token Pass eligible. Session metadata included both Token Pass and Baseten routes. There is no reliable per-deck price from the planning session alone because fx makes its own Gateway calls.

## What the planner hands off

Chalk's lesson writer plans the explanation, worked values, activity timing, worksheet questions and student actions. The coding agent receives the objective, scene titles, student-facing prompts and checks such as keeping a shaded boundary fixed when the number of pieces changes. It can inspect the Stage source, use the SDK, compile Blood and open screenshots from the classroom player. The review step can request a correction to the teaching plan, the code, or both.

## What the first attempts revealed

Both GLM 5.3 and GLM 5.3 Flash produced the lesson and its practice sheet before fx started. Both initial Flash coding attempts timed out at the four-minute inactivity threshold. Neither had written a scene. The GLM-planned lesson kept its three questions despite the missing slides.

The Flash-planned lesson with Kimi K3.1 Pro coding reached a playable deck on its first pass. Coding took 8m 14s with five successful renders. In Chrome, overlaying the two shaded fourths covered the shaded half. Adding a label to the number line put it at the midpoint. Review the final examples against the practice sheet before publishing.

## Holding the brief constant

For a separate coding-only comparison, both models received exactly the same five-scene assignment from a single planning run. Each started in a new copy of the same sandbox. The revised prompt requested a small first scene and an immediate compile, then incremental edits. It supplied syntax examples without choosing a layout. The inactivity threshold increased to eight minutes, with a twelve-minute total limit. The first observed file changes were around 20 seconds for Kimi and 192 seconds for Flash, sampled approximately every 11 seconds. Both compiled and rendered. Kimi produced all five assigned titles in 8m 56s. Flash produced four in 9m 42s, omitting the final prediction and proof. Both fx processes returned nonzero exit codes. An independent recompile recovered both decks. Chrome opened each scene and exercised controls without browser errors. The Kimi example needs clearer partition lines through the shaded region. The recovered files are separate from the three conversations above.

Results are single observations. The teacher-facing runs used independently drafted briefs and the earlier timeout. The coding-only trials used the revised instructions. No chat contains the coding agent's private trace. The number of renders counts successful preview batches. Only images opened from the last compiled version count toward its visual coverage. An opened image cannot establish factual accuracy.
