# A pawn's first trip

[Watch the 60-second MP4](first-trip.mp4?raw=true) or follow the moves below. The film has on-screen captions and no audio. On GitHub, the link may download the file; open it in a video player.

**0:00 · Chess Playground.** A white pawn sits on d2. There’s a star two squares ahead. How can we reach it?

**0:03 · Meet the pawn.** Look at the pieces of both colors. Which has a small, round head and a short base? The player picks the white pawn. The game points out both pawns.

**0:09 · Pawn parcel path.** Start at d2, trace straight through d3 to the star on d4, then choose **Check path**. That's one move, not two turns. A pawn can go two squares on its first move if both squares ahead are empty.

**0:18 · Board Explorer.** The star was on d4. In **A letter and a number**, find another square on the same row. Follow column **b** up from the bottom and row **4** across from the left. They meet at **b4**. Tap that square in the patch and choose **Check selection**.

**0:29 · A reward.** “You lit the lantern on b4.” The player earns 10 Lark Stars and a new castle tower, Foundation garden. It's fine to stop here.

**0:34 · Daily Puzzles.** Under **Practice**, the player opens a set of three boards and chooses **Start puzzles**. This time, the familiar b4 puzzle comes first. Can you find it without the moving pointers? Look for column b, row 4. [Your set may be different.](../DAILY_PUZZLES.md)

**0:44 · Squarelark.** Back at the pawn and its star: *Your first chess moves, at your pace.*

**0:48 · A first step.** Have fun with pieces, moves and patterns. This is a start, not professional training.

**0:54 · Curious for more?** Try a real board, a coach or a larger chess app with lessons and puzzles at your level.

## Play along

Start a new [Adventure](../CONNECTED_JOURNEY.md) for the first two pawn activities. For the square puzzle, open **Practice → Explore worlds → Chess Playground → Coordinates**. Choosing a game here leaves your Adventure stop in place. See the [play guide](../PLAY_GUIDE.md) for controls and [family guide](../FAMILY_GUIDE.md) for prompts.

## About the film

The original walkthrough used a fresh, unnamed local explorer in [Squarelark at `636dfdf`](https://github.com/ashwin-patil/Squarelark/commit/636dfdff41580e8d9311adc09d5dc8e73465f88d) (production build `4593c6845cc8b4131f32`). The [castle mark](../../public/icon.svg) and [piece drawings](../../src/components/FieldGuide.tsx) come from the app. The landscape, captions, tap rings and moving guides were added for the film; the guides aren't extra in-game hints. No player recordings or third-party footage were used.

The poster and closing cards credit [@ashwin-patil](https://github.com/ashwin-patil) with the same [GitHub icon and license](../images/THIRD_PARTY_NOTICES.txt) as the illustrated guides.

### Capture sources

The one-minute edition keeps the original captions and order through 0:48. It uses the castle **and star** throughout, not the simplified home-screen PNG. The new captures used unnamed, disposable explorers in local Chromium at 384 and 1152 CSS pixels wide. No grown-up challenge appears in the poster or film.

| Where to look | Source and changes |
|---|---|
| README banner | [#120](https://github.com/ashwin-patil/Squarelark/issues/120), `dffe66d59bc96a1536a616f0e36aab6945c7be8a`, offline build `2eced89f11147c84f52e`. Both sizes use the actual explorer picker's Hero. |
| Poster, opening, 0:09–0:34, 0:38–1:00 | [#117](https://github.com/ashwin-patil/Squarelark/issues/117), `14ce4ba4d2e4c9049ac5afecabc7d718f8314e7b`, offline build `25fa455d5e2dfc2326d1`. Board and result crops from a separate source archive, not a change to gameplay in #120. At 0:15 the translucent trace leads to d4; at 0:18 the submitted pawn has arrived. Compare the neutral b4 selection at 0:27 with the checked answer at 0:29 and receipt at 0:31. The Daily Puzzles tap at 0:43 is a selection, not a submitted answer. |
| 0:03–0:09, 0:34–0:38 and check buttons | Original piece choices, pawn feedback, puzzle list and controls still match play. The new 0:48 and 0:54 cards use the poster scene. |

Confirm the #117 board states still match the version being published. Checking this documentation branch alone does not verify that separate implementation.

## [Field Guide and media review (#120)](https://github.com/ashwin-patil/Squarelark/issues/120)

| Criterion | Review points |
|---|---|
| AC-01 | The [README](../../README.md) uses one linked picture with [phone](../images/hero-phone.png) and [wide](../images/hero.png) views of the [home scene](../../src/components/FieldGuide.tsx). The GitHub credit replaces the trail caption only in the documentation. [Navigation checks](../../tests/e2e/navigation.spec.ts) load the actual README fragment and check the image and profile link. |
| AC-02 | The [shared header and footer](../../src/app/page.tsx) use the [app icon](../../public/icon.svg). [Offline checks](../../tests/e2e/offline.spec.ts) cover the picker, saved home, lesson and cached files. [Move feedback](../../tests/e2e/move-feedback.spec.ts) retains the lark cheer. |
| AC-03 | Compare the README introduction with the last two captions above. A family should hear an invitation, not a promise of skill or a requirement to continue. |
| AC-04 | Open the [poster](first-trip.png), play the [film](first-trip.mp4?raw=true) through 1:00 and compare the steps and closing cards with this transcript. Check the published GitHub links as well as local playback. |
| AC-05 | The [screen map](../images/field-guide.svg) and [learner journey](../images/learner-journey.svg) now reflect Adventure, Practice and Treasure. In [the image folder](../images), `backup-flow`, `contribution-flow`, `family-skills`, `offline-flow`, `progress-flow`, `reward-flow` and `system-map` contain no obsolete brand or game captures. `project-mark.svg` already uses the exact castle and star. All ten SVGs retain profile credits. The 23 [historical evaluation images](../evaluation/evidence/README.md) retain their recorded hashes. |

Local checks do not establish GitHub rendering, visual legibility or editorial suitability. Review those independently before merge.
