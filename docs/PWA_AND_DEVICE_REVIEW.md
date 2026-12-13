# Offline delivery and device review

## Local production preview

```sh
npm run build
python -m http.server 3140 --bind 127.0.0.1 --directory out
```

Open `http://127.0.0.1:3140`. Only the production build registers `/sw.js`. A public host must serve `out/` over HTTPS at the origin root and serve `.webmanifest` as `application/manifest+json`. Use a short/no-cache lifetime for `sw.js` and HTML; hashed `_next/static/` assets can use long immutable caching. Do not deploy yet: the owner has authorized GitHub publishing, not public hosting.

The build creates local 180/192/512 PNG icons, a static manifest, and a content-hashed cache list containing all exported resources. No CDN, font host, analytics or runtime service is needed. Cache readiness is explicitly queried from the active worker; registration alone does not mean offline readiness. A failed/incomplete download leaves online play available and displays retry guidance.

New workers wait while old app windows are open. Finish/save, close **all** Squarelark tabs and installed windows, then reopen. No forced reload or `skipWaiting` can strand the current activity on mixed-version chunks. Old application caches are removed only at activation. IndexedDB progress is not deleted by a cache update.

Installation is progressive enhancement. Use Install app or Add to Home Screen only if the browser offers it; playing in a normal browser is supported. Browser-controlled storage eviction can remove both cached resources and profiles, even after installation. Keep a grown-up backup. Offline speech requires a local English voice and is never guaranteed.

## Evidence boundaries

`tests/e2e/offline.spec.ts` exercises offline reload, saved profile access, mission completion, and a production-worker update on an isolated local HTTP origin. The update fixture changes the worker/cache generation without touching shared build output; it verifies waiting behavior and preserved IndexedDB data. It does not prove an arbitrary future progress-schema migration.

| Environment | Automated evidence | Physical device status |
|---|---|---|
| Playwright Chromium, 360 x 800 phone viewport | First trail, expanded learning flows, portrait/landscape layout, production offline/update suite | Emulation only; no actual Android/other phone certification |
| Playwright WebKit, 1024 x 768 tablet viewport | Same production/browser suite | Emulation only; not Safari-on-iOS certification |
| Other mobile browsers, Firefox, desktop installation | Not claimed | Not tested |

Exact revision, results and screenshots belong to the PR and hosted Verify artifacts. Do not label a row passed until that command has executed on the reported revision.

The browser suite uses two workers to bound simultaneous browser/cache-download load on the local static server. An initial six-worker Windows run encountered hydration/download timeouts; the same assertions passed with bounded concurrency. No retries, skipped cases or relaxed assertions are used to hide those failures.

## Needs-human-review checklist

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
