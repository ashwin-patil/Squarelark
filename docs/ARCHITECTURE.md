# 🏗️ Squarelark at a glance

[Project home](../README.md) · [All docs](README.md) · [Non-technical play guide](PLAY_GUIDE.md)

**One static web app; learning happens in the browser.** There is no application backend, account service or runtime AI dependency.

## 1. System boundary

![System map: a static host delivers the UI and production service worker; browser-local components handle game rules and learning, with separate IndexedDB records and cached app files. Backups are explicit user-managed JSON files. Credit: GitHub @ashwin-patil.](images/system-map.svg)

**Two stores, two jobs:** cached files enable offline delivery; IndexedDB retains explorers. A normal app-cache update does not delete learning records. Browser data cleanup can remove both. The backup file leaves browser storage only through a user-requested download; no backup-upload service exists.

## 2. Component map

| Component | Responsibility | Start reading |
|---|---|---|
| App shell | Active explorer, screen navigation, save guard and visible persistence errors. | [`src/app/page.tsx`](../src/app/page.tsx) |
| Field guide | Entry experience, avatars, reusable artwork/icons, Today and local speech. | [`FieldGuide.tsx`](../src/components/FieldGuide.tsx) |
| Mission player | Board input, activity feedback, hints/demonstrations and attempt delivery. | [`MissionPlayer.tsx`](../src/components/MissionPlayer.tsx) |
| Explorer pages | Daily outings, worlds, the Vision round lobby, treasure room and practice journal. | [`ExplorerPages.tsx`](../src/components/ExplorerPages.tsx) |
| Grown-up area | Profile settings, pause, backup/restore and confirmed reset/deletion. | [`GrownUps.tsx`](../src/components/GrownUps.tsx) |
| Content + rules | Original first trail/full catalog, schemas, move geometry, objectives and bounded solving. | [`content/`](../content/), [`game.ts`](../src/game.ts), [`engine.ts`](../src/engine.ts) |
| Learning + storage | Foundation recommendations, event validation, assistance, round and adventure continuation, badges/calendar, migration and revision-checked transactions. | [`curriculum.ts`](../src/curriculum.ts), [`learning.ts`](../src/learning.ts) |
| Offline delivery | Cache readiness, update messaging, content-hashed precache and static preview. | [`pwa.tsx`](../src/pwa.tsx), [`build.mjs`](../scripts/build.mjs), [`service-worker.js`](../scripts/service-worker.js) |

The static host is a delivery dependency, not a learning-record API. Shared-browser profiles separate records but are **not an authorization boundary**.

## 3. From an attempt to saved progress

![Progress flow: evaluate an action, apply deduplicated learning events to the captured explorer, then validate and compare the stored revision inside a transaction. Commit history, cursor and awards together, or show an explicit error. Credit: GitHub @ashwin-patil.](images/progress-flow.svg)

| Invariant | Why it matters |
|---|---|
| Completion, outing cursor and awards commit together. | A saved reward cannot get ahead of its learning evidence. |
| Duplicate event IDs do not create new history/rewards. | Retrying delivery does not double-count. |
| Hinted/demonstrated work stays marked as assisted. | Participation is not silently promoted to independent mastery. |
| A stale revision cannot overwrite newer progress. | Another tab's committed work is protected; this is conflict detection, not live collaboration. |
| Stable activity IDs, skill mappings and content versions persist. | Content edits must not reinterpret old evidence. |

Vision records canonical target IDs and the facing used for each attempt. Orientation changes board order, labels and keyboard travel, not the coordinate passed to the rule engine. The learning state advances a round cursor only with a saved completion for its expected target. Schema v3 adds the per-explorer orientation and round; backups retain the same envelope and can import v1/v2 states without inventing Vision history.

Movement activities add a discriminated `movement` content kind and distinct `movement-<piece>` practice skills, not new badge evidence. The player validates full square sequences against empty-board geometry and renders SVG movement arrows over the shared keyboard-accessible board. Pointer samples are interpolated in board coordinates; taps and keyboard choices feed the same path check. Existing v3 history/completion/help fields persist the new activities without a storage-shape change; old IDs and skill mappings are untouched. The explicit `dailyKinds`/`dailyCatalog` keep new practice out of the legacy Daily discovery schedule.

## 4. Offline and update lifecycle

![Offline lifecycle: build and version app files, precache and confirm readiness, then play offline. A new worker waits until all old windows close before activating; learning records are retained. Credit: GitHub @ashwin-patil.](images/offline-flow.svg)

No forced `skipWaiting` update or mid-lesson reload. Asset-cache version, learning-state schema version and activity content version are separate contracts. Offline caching is production-only; public hosting must serve `out/` at the origin root over HTTPS. Public deployment still requires approval.

## Change safely

| Changing… | Check / read |
|---|---|
| Activity content or objectives | `npm run validate:content`; [content rules and provenance](CONTENT_AND_RULES.md). |
| Progress, help, adventures or awards | [`tests/app/learning.test.ts`](../tests/app/learning.test.ts), [`tests/app/progress.test.ts`](../tests/app/progress.test.ts); [technical decisions](DECISIONS.md). |
| Screens or interaction | [`tests/e2e/first-adventure.spec.ts`](../tests/e2e/first-adventure.spec.ts), [`tests/e2e/learning.spec.ts`](../tests/e2e/learning.spec.ts), [`tests/e2e/movement.spec.ts`](../tests/e2e/movement.spec.ts); human review where automated checks cannot establish usability. |
| Offline caching or preview delivery | [`tests/e2e/offline.spec.ts`](../tests/e2e/offline.spec.ts), [`tests/test_preview_server.py`](../tests/test_preview_server.py); [device/hosting notes](PWA_AND_DEVICE_REVIEW.md). |
| Any implementation | `python scripts/verify.py`; preserve issue scope, acceptance IDs and revision-bound evidence. |

**Evidence boundary:** Chromium phone/WebKit tablet emulation is not physical Android/iOS certification. Mastery thresholds are documented heuristics. See the [merged MVP acceptance record](https://github.com/ashwin-patil/Squarelark/pull/3) for the owner's decision and [device checklist](PWA_AND_DEVICE_REVIEW.md#needs-human-review-checklist) for unperformed qualification.
