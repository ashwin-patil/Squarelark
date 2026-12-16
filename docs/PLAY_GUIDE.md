# 🧭 Play, explore and keep progress safe

[Project home](../README.md) · [Child & parent views](FAMILY_GUIDE.md) · [All docs](README.md) · [Technical view](ARCHITECTURE.md)

**Start small. Ask for help. Stop when you like.** No account or full chess game is needed.

## Find your way

| Screen / control | Do this |
|---|---|
| **Explorer picker** | Choose an explorer or create one with an optional nickname and an owl, fox or frog buddy. Use the header switcher to change explorers. |
| **Today** | Use **Continue adventure** to resume the recommended route, or open its map. The separate practice suggestion and **The Knight Trail** remain available. |
| **Journey map** | Follow the winding, named route through all six open worlds. Completed, current and upcoming stops are labeled; choose another stop to explore without changing the saved place. Replay or explore when you reach the end. |
| **Vision practice** | Place a marker on each of four app-chosen squares. Choose White-facing or Black-facing before or during a round. A grown-up can choose a hidden target and say it aloud before handing over. Open **Explore the board** for unscored free play. |
| **Daily adventure** | Optional mixed outing with its own saved route. It is not the recommended next stop on Today. |
| **Read the Move** | Choose a learning stage: Basic moves, Captures and check, Complete notation, or Game-record reading. Start with basics or jump to any stage; use Continue for the first unfinished example. Select the piece and its destination, then answer a record question where offered. |
| **Explore worlds** | Board Explorer and Vision live in Foundation garden. Piece Parade has recognition and four movement games per piece; Movement Forest groups knight, rook and bishop games; Pawn Paths holds pawn races; Interactions Garden teaches attacks, defenses, trades and gambits; Tactics Trail has tactical patterns and king-safety puzzles. Every world stays open. |
| **Movement ribbons** | In Piece Parade, follow the arrows or tap a guided square to replay its golden path, then try paths without arrows. Draw from the piece through each square, tap the squares in order, or use arrow keys and Enter; press **Check path**. If a traced path does not match the piece's rule, the board highlights the off-rule path and rule cue so you can try again. For star-choice games, mark every reachable offered star and check. |
| **On the board** | Drag a piece to a destination square, tap the piece and its destination, or use arrow keys to focus and Enter to choose. An illegal move shows a brief on-board visual cue and returns the piece to its square; after three misses, **Get a hint** gently pulses to offer help. Follow each mission's objective. |
| **Help** | Use hints, demonstrations or Listen where available. Text remains available without speech. |
| **Grown-ups** | Open the small arithmetic challenge for settings and recovery. It prevents accidental taps, not unauthorized access. |

Reload opens **Today**. The recommended journey place, unfinished Knight Trail, Daily adventure stop and Vision round are saved per explorer. The unfinished activity board itself is not restored: transient moves/selections start fresh, while requested help and recorded progress remain. Journey stops advance only when completed through the journey; exploring another activity does not move its place. Turning the Vision board changes where a square appears, not its name: `a4` stays `a4`. For a parent prompt, choose the coordinate before handing over, then say it aloud; the learner-facing board keeps the answer hidden until placement. Free-board markers are temporary and do not enter the journal. Listen is optional.

After a journey stop, choose the named **Next** action or swipe left on the celebration to continue. Neither action is automatic; **Done for now** is always available. The selected outing length offers a natural pause, with an explicit option to keep going. An unfinished board is never claimed to resume.

After foundations and Vision, Today suggests each piece's introduction and movement games, with board revisits between learning. In **Piece Parade**, use **Continue Pawn/Rook/Knight/Bishop/Queen/King** to return to that piece's first unfinished activity. You may instead pick any card. In new interaction/tactic games, choose a white piece and a destination. An incorrect legal move counts as practice; restart to try another. A king's unsafe square is not a legal move, and a pinned piece cannot expose its king. These are bounded examples only: no castling, en passant, promotion choice or full-game opponent is included.

Use **File and rank labels: on/off** in Vision to hide or restore the small letters and numbers on the board edges. Labels start on and the choice is saved for each explorer across rounds, grown-up prompts and the free board. Turning them off does not hide an app-chosen target prompt, change square names for assistive technology or alter progress. You can turn the labels back on during practice.

The grown-up **Daily adventure and journey length** setting controls when the route offers a stopping point (four or five stops); it never blocks an intentional continuation. The route has a clear ending with replay or open-world exploration.

## Read the Move at your pace

The stage selector is saved per explorer. Each teaching section has 3-5 examples: try the first together with an arrow, then read varied moves yourself. **Next example** stays within that short section; **Finish section** returns to the choices. Once a stage is explored, **Try next stage** is an invitation, not an automatic jump. **Done for now** and the back button let you stop; completed work remains saved. Reload resumes from the first unfinished example, not a half-played board.

Basic moves omit captures, check and other advanced symbols. Complete notation introduces file/rank/both disambiguation, promotion choices, castling and en passant in legal positions. Castling moves the king and rook; en passant removes the pawn beside the destination and shows the immediately preceding move. The position story supplies retained castling rights. **Get a hint**, **Show me**, restart and local Listen appear before the position details; arrow keys/Enter remain available. Help is kept across restart and reload.

Game-record examples show move numbers (`1.` for White, `1...` for Black), results (`1-0`, `0-1`, `1/2-1/2`, `*`) and common annotation marks. Play the move, then identify the record's meaning. `!`, `?`, `!!`, `??`, `!?` and `?!` are illustrative annotator opinions, not engine grades or legal move symbols. These authored examples are not a PGN importer, game editor or unrestricted chess match.

## 🏰 Understand the rewards

![Reward flow: practice builds history; helped completions count as participation; mastery needs at least three distinct independent completions across two sessions, with both skills for combined badges. Credit: GitHub @ashwin-patil.](images/reward-flow.svg)

Ten badges cover eight core skills and two combined-skill achievements. Combined badges need evidence from both relevant skills. Badge thresholds are curriculum heuristics, not a certified ability assessment.

Movement ribbons have their own journal labels and participation records; they do not earn existing recognition, route or pawn-race mastery badges. Guided arrows and **Show me** count as demonstrated work even after restarting or reloading.

**Practice is not a streak:** active days and weeks accumulate; breaks do not take them away. Opening the app alone does not count as practice.

## 🔒 Keep progress safe

![Backup flow: open Grown-ups, download the latest saved explorers, keep the JSON file privately, select it to restore, and explicitly confirm replacement of all explorers. Credit: GitHub @ashwin-patil.](images/backup-flow.svg)

| Situation | Action |
|---|---|
| Before clearing browser data or changing devices | Download a backup in **Grown-ups**. On the other browser/device, select that file and confirm restore. This is manual transfer, not automatic sync. |
| Before updating | Keep the old backup separately. An older app cannot read the new saved format. See [upgrade and rollback](CONTENT_AND_RULES.md#backup-safety). |
| Restoring a backup | Review first: restore **replaces all explorers**, not just the selected one. It does not merge histories. |
| Another tab changed progress | Use **Read latest saved progress**, review the updated state, then retry. Do not assume the old tab has the latest data. |
| **Temporary play — not saved** appears | Use **Download temporary-play backup** to rescue this tab's unsaved play before reloading. Existing saved explorers are separate. |
| Backup exceeds 10 MB | The action reports an error without trimming local history. Do not clear browser data: no usable export was created. |
| Reset/delete | Read the confirmation. Reset keeps nickname/avatar/settings; deletion removes that explorer. Other explorers remain. |

Anyone using the browser can switch explorers. A backup contains nicknames, settings and learning history, including help and categories such as wrong answers, illegal moves and progress. It does not store drawings or finger movements. Keep it private.

## 📱 Go offline or update

| Before going offline | When an update is ready |
|---|---|
| Open the production app online. Wait for **Ready for offline play**. Install only if your browser offers it; ordinary browser play works too. | Finish and save, close **every** Squarelark tab and installed window, then reopen. The update waits rather than replacing files underneath a lesson. |

If offline readiness fails, stay online and reload to retry. Local speech is optional and device-dependent. Browser cleanup/eviction can remove both app downloads and learning records, even after installation.

For supported evidence and hosting details, see [offline delivery and device review](PWA_AND_DEVICE_REVIEW.md). Physical-device and assistive-technology certification are not claimed.
