<p align="center">
  <img src="docs/images/project-mark.svg" width="220" height="233" alt="Squarelark provisional castle-and-star project mark, credited to GitHub @ashwin-patil">
</p>

<h1 align="center">Squarelark</h1>
<p align="center"><strong>Your first chess moves, at your pace.</strong></p>
<p align="center">A welcoming, local-first chess adventure for phones and tablets.</p>

<p align="center">
  <a href="#-what-you-can-do-today">Features</a> ·
  <a href="docs/PLAY_GUIDE.md">Play guide</a> ·
  <a href="docs/FAMILY_GUIDE.md">Child &amp; parent guide</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="#-run-locally">Run locally</a> ·
  <a href="docs/README.md">All docs</a>
</p>

## 🌱 Our vision

Make the first steps in chess feel like exploration, not an exam. Begin with pieces and squares, build confidence through short missions, and celebrate practice without punishing breaks.

**No account. No ads or analytics. No streak pressure.** Learning records stay in the current browser; grown-ups choose when to download a backup.

## 🧭 What you can do today

| | Capability | What it means |
|---|---|---|
| ♞ | **Learn through play** | 164 original world activities, including 44 Read the Move examples, plus four-target Vision rounds, grown-up-selected coordinate prompts and an unscored free board. Start in Chess Playground or pick any open world. |
| 🗺️ | **Follow one connected adventure** | Continue the per-explorer recommended route, with a winding map, named next stops and an explicit end. Four/five-stop outing breaks are optional, not locks; replay and world browsing stay open. |
| 💡 | **Get help without penalty** | Hints, demonstrations and optional local English narration; text is always available. Help is distinguished from independent mastery. |
| 🏰 | **See progress grow** | A practice journal, castle rewards and ten evidence-linked mastery badges. Practice days and weeks accumulate without resetting after breaks. |
| 👥 | **Share a device** | Separate explorers with optional nicknames, avatars, histories and rewards. No online identity required. |
| 🛡️ | **Keep grown-ups in control** | Pause play, choose outing length, skip familiar introductions, back up/restore, reset progress or delete an explorer. |
| 📱 | **Play offline** | Production caching and optional installation where supported. Wait for **Ready for offline play** before disconnecting. |

### Ways to explore

| Meet the pieces | Read the board | Knight jumps | Rook routes |
|---|---|---|---|
| 6 introductions + 24 movement games | 16 activities | 8 activities | 6 activities |
| **Bishop paths** | **Danger detective** | **Knight forks** | **Pawn races** |
| 6 activities | 6 activities | 6 activities | 6 activities |

These are simplified learning games. For full games, open [Mini Chess League](docs/MINI_CHESS_LEAGUE.md) stages 8–10 under Practice. Choose a side and a local opponent, with or without guidance. Matches stay in memory only. See [activity rules and content](docs/CONTENT_AND_RULES.md).

## 🚶 Your first adventure

Use **Play** or **Continue** in **Adventure**, or open the winding journey map to inspect and choose activities. [New journeys](docs/CONNECTED_JOURNEY.md) start with a pawn and end with king safety and check. Older journeys keep their place and sequence until replay. **Vision practice** and **Explore worlds** remain available under **Practice** without moving the saved journey stop. Vision includes app-chosen rounds, a grown-up-chosen hidden target and an unscored free board. An unfinished activity board starts fresh after leaving; the saved journey place, requested help and recorded progress remain.

In the **Little Explorer** worlds, meet each piece and try four games per piece: guided tracing, your own paths and reachable-star choices. **Chess Adventurer** covers Vision, attacks, defense, trades and king safety. **Chess Detective** offers optional tactical patterns and challenges. These are bounded mini-positions, not a complete chess ruleset. Draw with a finger or mouse, tap the squares in order, or use arrow keys and Enter. Hints are welcome; breaks never remove earned milestones. Follow the [visual play guide](docs/PLAY_GUIDE.md) for screen-by-screen actions.

**Read the Move** is a separate board game with four selectable stages: basic moves, captures/check, complete notation, and game-record reading. New explorers start at basics; every stage remains open. Play the prompted move, choose a promotion when needed, then discover what its notation means. Later stages include disambiguation, castling, en passant, move numbers, results and annotator marks. These legal examples do not change the simplified rules of other games or add a full-game opponent.

## 👪 Child view, parent view

| For the child | For the parent |
|---|---|
| Notice a piece or square, try a move, ask for help, and replay at your own pace. | Ask for explanations, notice assistance, celebrate effort, and protect local progress. |
| Practice piece recognition, board coordinates, movement, route planning, threats, exchanges, tactics, king safety and pawn promotion. | Use the journal and badge evidence as conversation starters, not a standardized ability score. |

[See the child and parent guide](docs/FAMILY_GUIDE.md) for each activity's intended skills and practical parent prompts. These are chess practice opportunities, not guaranteed learning gains or a claim that the app teaches the complete rules of chess.

## 🔒 Your device, your progress

| Stays here | You control | Know the limits |
|---|---|---|
| Profiles, activity history and rewards in this browser's IndexedDB. | Explicit JSON backup download and confirmed restore. | No automatic sync. Clearing browser data or storage eviction can erase progress. |
| App files cached separately for offline play. | Optional installation and local voice availability. | Installation does not guarantee permanent storage or offline speech. |

Shared-device profiles and the grown-up entry challenge are **not privacy locks**. Restore replaces all explorers; it does not merge them. Backups have a 10 MB limit. See [backup and recovery actions](docs/PLAY_GUIDE.md#-keep-progress-safe).

## 🛠️ Run locally

Use **Node.js 22.12+** and **Python 3.12+** from the repository root.

```sh
npm ci
python -m pip install --requirement requirements-governance.txt
npx playwright install chromium webkit
npm run dev
```

Open **http://localhost:3000**. Development mode does not install an offline service worker.

| Need | Command / guide |
|---|---|
| Verify the project | `python scripts/verify.py` runs governance checks, lint, type checks, unit/content tests, static build and browser tests. See [when verification runs](docs/setup-and-configuration.md#when-verification-runs) before pushing. |
| Check activity content | `npm run validate:content` |
| Build static output | `npm run build` writes `out/`. |
| Preview offline behavior | After building: `python scripts/serve.py 3140 --directory out`; open **http://127.0.0.1:3140**. |
| Linux browser dependencies | If Playwright reports missing system libraries: `npx playwright install --with-deps chromium webkit`. |

Hosting requires separate approval. Technical delivery requirements are in [offline delivery and device review](docs/PWA_AND_DEVICE_REVIEW.md).

## 📚 Choose your path

| For | Start here |
|---|---|
| Children and parents | [Two perspectives, skills practiced and parent prompts](docs/FAMILY_GUIDE.md) |
| All learners and grown-ups | [Play, rewards, backups and recovery](docs/PLAY_GUIDE.md) |
| Architects and developers | [Components, data flow and offline updates](docs/ARCHITECTURE.md) |
| Content authors | [Curriculum, mini-game rules and validation](docs/CONTENT_AND_RULES.md) |
| Reviewers and contributors | [Evidence, delivery process and contribution guidance](docs/README.md#review-and-contribute) |
| Product planning | [Original PRD and current capabilities](https://github.com/ashwin-patil/Squarelark/issues/1) · [Merged MVP and acceptance evidence](https://github.com/ashwin-patil/Squarelark/pull/3) |

**Status:** The expanded MVP is merged, and the owner accepted its browser/screenshot evidence. Physical-device qualification, assistive-technology testing and observed learner studies are not claimed. Public deployment and final brand/legal clearance remain separate decisions. The project mark above is the existing provisional application icon, not an approved final logo.

Documentation illustrations carry the GitHub icon and [@ashwin-patil](https://github.com/ashwin-patil) credit in their footers. [Image attribution and icon license](docs/images/THIRD_PARTY_NOTICES.txt).
