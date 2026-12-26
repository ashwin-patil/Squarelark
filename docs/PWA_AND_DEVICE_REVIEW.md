# Offline delivery and device review

## Local production preview

```sh
npm run build
python scripts/serve.py 3140 --directory out
```

Open `http://127.0.0.1:3140`. Only the production build registers `/sw.js`. A public host must serve `out/` over HTTPS at the origin root and serve `.webmanifest` as `application/manifest+json`. Use a short/no-cache lifetime for `sw.js` and HTML; hashed `_next/static/` assets can use long immutable caching. Do not deploy yet: the owner has authorized GitHub publishing, not public hosting.

The build creates local 180/192/512 PNG icons, a static manifest, and a content-hashed cache list containing all exported resources. No CDN, font host, analytics or runtime service is needed. Wait for **Ready for offline play on this device** in the tab you will use. The activated worker must control that page and confirm its complete cache in the current check. A registration, an earlier reply or a waiting update is not enough. If confirmation times out, stay online, finish and save, then reload. A delayed controller can still confirm readiness without a reload. Do not clear site data.

New workers wait while old app windows are open. Finish/save, close **all** Squarelark tabs and installed windows, then reopen. No forced reload or `skipWaiting` can strand the current activity on mixed-version chunks. Old application caches are removed only at activation. IndexedDB progress is not deleted by a cache update.

Installation is progressive enhancement. Use Install app or Add to Home Screen only if the browser offers it; playing in a normal browser is supported. Browser-controlled storage eviction can remove both cached resources and profiles, even after installation. Keep a grown-up backup. Offline speech requires a local English voice and is never guaranteed.

## Evidence boundaries

For [SQ-38](https://github.com/ashwin-patil/Squarelark/issues/93), [controlled event ordering](../tests/app/offline.test.ts) covers delayed activation/control, expired and superseded cache replies, failure guidance and recovery (AC-01). The [saved lesson](../tests/e2e/offline.spec.ts), [League](../tests/e2e/mini-chess-league.spec.ts) and [Full Chess](../tests/e2e/full-chess.spec.ts) tests [observe the first Ready](../tests/fixtures/offline.ts) from before navigation and check the live controller before disconnecting. The two chess fixtures require control on the initial page **before** the existing seeded-profile reload, then verify the replacement page independently (AC-02).

In the [failed WebKit shard](https://github.com/ashwin-patil/Squarelark/actions/runs/50540392121/job/155947118021) at `0358a0c9`, both fixtures reloaded during preparation. To isolate the ordering on that production build, hold the cache-only `/404.html` response, start a reload, release that asset when the second document request reaches the server, then return the document after the outgoing page reports an activated controller. Both engines produced a replacement page with no controller despite an activated registration and complete `CACHE_STATUS`. Releasing the asset and confirming control **before** starting the reload produced controlled pages on both. This reproduces the failure mechanism, not the exact claim instant in the hosted traces. If interrupted during installation, follow the online reload guidance rather than clearing data or forcing takeover.

The production update fixture changes the worker/cache generation and marks the HTML and SVG bytes on an isolated local origin without modifying shared build output. Two caches are expected while an update waits. It checks the controlling generation, the actual document and icon served offline and the saved lesson with another old window open, then the new generation, retirement of only the old app cache and unchanged IndexedDB progress after the last old window closes (AC-03). This does not prove a future schema migration or establish why an earlier run retained two caches.

### [RC1 offline startup (#106)](https://github.com/ashwin-patil/Squarelark/issues/106)

- **AC-01, fresh start:** The [prize](https://github.com/ashwin-patil/Squarelark/actions/runs/50572280332/job/156047142476) and [Daily Adventure](https://github.com/ashwin-patil/Squarelark/actions/runs/50594483360/job/156115748859) traces show a seeded reload during preparation. The prize assertion ended at five seconds; Daily Adventure saw the eight-second warning. Neither reached disconnection. On `7c6b8018`, the controlled ordering above with the Daily seed reproduced the warning on tablet WebKit: the replacement document returned HTTP 200 with no controller despite an activated registration and a complete cache. The hosted traces do not record the exact claim instant.
- **AC-02:** [Daily Adventure](../tests/e2e/learning.spec.ts) and [Treasure](../tests/e2e/rewards.spec.ts) now check the first page before seeding and the replacement before going offline. The [shared assertion](../tests/fixtures/offline.ts) compares the controller's cache reply with the build in `out/sw.js`. Treasure checks that leaving after reveal keeps the prize pending and the saved awards intact, then closing it adds exactly one receipt across reload.
- **AC-03, upgrade:** The single WebKit diagnostic on the same build served generation 2 HTML and SVG offline on the first reopen and preserved IndexedDB. The earlier [rejected navigation](https://github.com/ashwin-patil/Squarelark/pull/96) remains unexplained; this is not an upgrade fix. Keep the first navigation after closing both old windows in the [update test](../tests/e2e/offline.spec.ts) without a retry.
- **AC-04 (pending):** Record actual iPad Safari and Home Screen results separately, including OS, browser, build, first Ready, disconnected prize reload and first offline reopen after an update. Emulation does not cover either physical path.

### Browser evidence and preview server

| Environment | Automated evidence | Physical device status |
|---|---|---|
| Playwright Chromium, 360 x 800 phone viewport | First trail, expanded learning flows, portrait/landscape layout, production offline/update suite | Emulation only; no actual Android/other phone certification |
| Playwright WebKit, 1024 x 768 tablet viewport | Same production/browser suite | Emulation only; not Safari-on-iOS certification |
| Other mobile browsers, Firefox, desktop installation | Not claimed | Not tested |

Exact revision, results and screenshots belong to the PR and hosted Verify artifacts. Do not label a row passed until that command has executed on the reported revision.

The browser suite uses two workers and the loopback-only `scripts/serve.py`
production preview. Its pending-connection queue accommodates page chunks and
service-worker precaching arriving together; merely reducing browser concurrency
did not eliminate the original server's intermittent connection failures.
`tests/test_preview_server.py` exercises a 24-connection burst before the accept
loop resumes. Playwright retains failed-test traces, including console and network
events, in `test-results/` and the hosted `squarelark-browser-evidence` artifact.
Use [`gateTest` and `grownups(page)`](../tests/fixtures/grownups.ts) for cases that enter credentials. The fixture disables traces and fallback failure snapshots. Locator assertions can still attach their own accessibility snapshots: while a PIN or code may be present, use `expectGateVisible` or poll only non-sensitive state. This includes the first settings assertion after Enter: the form may still contain a masked PIN if submission failed. Probe that failure with a non-secret placeholder in a password field and check that the missing settings button produces no form snapshot or value. Keep any manual captures outside the credential flow.
No retries, skipped cases, longer timeouts or relaxed assertions are used.

At original revision `6cb70b0ca7f759b378157a92a9abf524affde8f6`, a full
three-repeat trace run passed 66/66, but a subsequent targeted eight-repeat run
passed only 47/48. The failed Chromium world-mission case never reached its
textbox: HTML returned 200 while four initial JavaScript requests failed with
`net::ERR_CONNECTION_REFUSED` in 6-11 ms. The offline component also remained at
its pre-hydration text. This occurrence is a script-delivery failure, not evidence
of an IndexedDB failure. An independent frozen-revision run on port 3151 likewise
recorded a refused initial JavaScript chunk in the daily-adventure case.

The Windows Python 3.14.4 server used a pending-connection queue of five. A
controlled 24-connection burst admitted six connections and timed out eighteen
with that queue; the preview's queue of 128 admitted all 24. This supports a
local server capacity correction; it does not prove that the older rename and
offline-reload observations shared this cause, nor does a finite passing run
certify every host or real device. Final revision-bound results belong to the PR.

## Full chess device check

For the matched SQ-36 retest, use the [adult timing worksheet and anonymous ledger](evaluation/10_SQ36_MATCHED_RETEST.md#ac-02--physical-device-and-adult-timing). It describes how to reach repeatable positions using ordinary play, distinguish cold launch from move timings, and record missing coverage.

For [SQ-27](MINI_CHESS_LEAGUE.md#sq-27-evidence), use physical Android/Chrome and iPad/Safari first, including older supported hardware, then desktop web. Record model, OS, browser version and revision. Capture cold launch separately. Reuse a fixed set of at least 30 opening, crowded middlegame and endgame positions per difficulty per device. Use a local performance trace to time input through visible feedback (p95 target at most 100 ms) and completed learner move through visible opponent reply (p95 at most 1 s). Report sustained timings and sample counts separately from cold start. Verify the 500 ms search cutoff and offline play. Do not collect child data. Emulation is not hardware evidence.

Compare clean base and candidate production exports with the same Node toolchain: sum gzip level 9 bytes separately for every `ASSETS` URL in `out/sw.js` (map `/` to `index.html`, counting both URLs). Include worker chunks and notices. The incremental budget is 100 KiB, not a limit on the whole app.

## Offline narration evidence

For [#118](https://github.com/ashwin-patil/Squarelark/issues/118), use the [family setup steps](PLAY_GUIDE.md#choose-a-listen-voice). The automated checks use synthetic voices; they cannot establish what a device offers or how a voice sounds.

| Criterion | Implementation and evidence |
|---|---|
| AC-01 | [Picker](../src/components/VoiceSettings.tsx) and [voice filtering](../src/voices.ts): [unit cases](../tests/app/voices.test.ts) and [preview scenario](../tests/e2e/learning.spec.ts) cover late discovery, local English locales, explicit play/stop, removal and Automatic. |
| AC-02 | [Preference](../src/voices.ts): the same tests cover blocked storage and unavailable choices. The [offline scenario](../tests/e2e/learning.spec.ts) compares a real download with the pre-selection explorer backup, then reloads offline. |
| AC-03 | [Listen](../src/components/FieldGuide.tsx): the [offline lesson](../tests/e2e/learning.spec.ts) checks voice identity against a remote twin, replay, progress, hint text, failure, fallback and exit. [Notation speech order](../tests/e2e/notation-feedback.spec.ts) checks cancellation before rapid promotion, hint and demonstration playback. |
| AC-04 | **iPad Safari: untested. Android Chrome: untested.** Independent listening and approval pending. On each physical device, compare Automatic and available alternatives offline using the preview and actual lessons. Record revision, date, reviewer, OS/browser, voice/locale, how `g1`, `f3` and `e4` sound, pace, clarity, preference and whether Stop and exit silence speech. Mark unavailable combinations unsupported and untried ones untested; keep subjective judgments separate from automated results. |

Media impact: the [guide illustrations](images/) describe settings and optional local speech without showing the picker. The [First Trip poster and silent walkthrough](media/first-trip.md) cover play, not voice setup or playback. Idle Listen is unchanged; no current example needs replacement for this change. Archived evaluation screenshots remain historical.

## Needs-human-review checklist

- [ ] [#124 AC-01/04](https://github.com/ashwin-patil/Squarelark/issues/124) (pending): on a shared phone and tablet with disposable explorers, check first setup before and after creating an explorer, masked input, text zoom, keyboard and screen-reader labels/focus. Check that a caregiver understands who can set the first PIN, the three-try delay, private-session limitations and why this is not encryption. Verify relock on background/return, cancel and profile switch; play and pause rules must still hold. Offline, change the PIN, recover once, verify the old code fails and progress remains. Ask where to keep the replacement and what happens if both are lost. Record only device, browser, revision and outcomes; no codes, PINs, form images, recordings or real child data.
- [ ] [#124 AC-03/04](https://github.com/ashwin-patil/Squarelark/issues/124) (pending): offline, download the blank card before starting setup or replacement. Print just the card, check legibility and room for all eight handwritten groups, and confirm that the adult knows to keep the PIN off the card and destroy the old card only after finishing. Never photograph or attach a filled card.
- [ ] SQ-38 AC-04 (pending): on physical phone Chrome and tablet Safari, record installation availability, first Ready, disconnected relaunch and saved-lesson continuation. Reconnect, leave an old lesson open during an update, verify it still works, then close all app windows and check the new version and saved progress offline. Record both revisions, device, OS, browser version, date, reviewer and outcomes separately; independent review is still required.
- [ ] Representative physical phone: browser/OS/version, touch accuracy, rotation and short landscape.
- [ ] Representative physical tablet: same checks, reachability and legible board at text zoom.
- [ ] Keyboard/focus and screen reader on chosen real assistive technology.
- [ ] Install if offered, close/relaunch installed window, wait for cache readiness, disconnect, finish activity.
- [ ] Voice available/unavailable behavior; no remote voice dependency.
- [ ] Device storage denied/full/evicted and private browsing limitations explained accurately.
- [ ] A beginner understands pieces, coordinates, hints and natural daily finish without pressure.
- [ ] Grown-up understands assistance/mastery, backups, replacement/reset/deletion and shared-device privacy.
- [ ] Working name, final logo, launch markets and any necessary trademark review approved separately.

Record date, tested full revision, device/browser versions, observed result and reviewer rather than simply checking boxes from a screenshot.
