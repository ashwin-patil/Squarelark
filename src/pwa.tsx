"use client";

import { useEffect, useState } from "react";

const retry = "Offline readiness could not be confirmed. Stay online and reload to retry.";

function watchOffline(setStatus: (message: string) => void, setWaiting: (waiting: boolean) => void) {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) {
    setStatus("Offline caching is unavailable here. Use this site online; installation needs HTTPS or localhost.");
    return;
  }
  const service = navigator.serviceWorker;
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  let port: MessagePort | undefined;
  let timer: number;

  function cancelCheck() {
    window.clearTimeout(timer);
    port?.close();
    port = undefined;
  }
  function preparing() {
    cancelCheck();
    setStatus("Preparing offline play...");
    timer = window.setTimeout(() => {
      cancelCheck();
      setStatus(retry);
    }, 8000);
  }

  preparing();
  void service.register("/sw.js", { updateViaCache: "none" }).then(registration => {
    if (signal.aborted) return;
    let confirmed: ServiceWorker | undefined;
    // An active registration (even serviceWorker.ready) need not control this document.
    function currentWorker() {
      const worker = service.controller;
      return worker?.state === "activated" && worker === registration.active ? worker : undefined;
    }
    function check(event?: Event) {
      setWaiting(!!registration.waiting);
      for (const candidate of [registration.installing, registration.waiting, registration.active]) {
        candidate?.addEventListener("statechange", check, { signal, once: true });
      }
      const worker = currentWorker();
      if (worker && worker === confirmed) return;
      confirmed = undefined;
      if (event?.type === "statechange" && !registration.active && !registration.installing && !registration.waiting) {
        cancelCheck();
        setStatus("Offline download failed. Stay online and reload to retry.");
        return;
      }
      preparing();
      if (!worker) return;
      const { port1, port2 } = new MessageChannel();
      port = port1;
      port1.onmessage = event => {
        if (port !== port1) return;
        cancelCheck();
        if (worker !== currentWorker()) {
          check();
          return;
        }
        if (event.data?.ready === true) {
          confirmed = worker;
          setStatus("Ready for offline play on this device.");
        } else {
          setStatus("Offline files are incomplete. Stay online and reload to retry.");
        }
      };
      try {
        worker.postMessage("CACHE_STATUS", [port2]);
      } catch (error) {
        console.error("Squarelark offline check failed", error);
        cancelCheck();
        setStatus(retry);
      }
    }
    service.addEventListener("controllerchange", check, { signal });
    registration.addEventListener("updatefound", check, { signal });
    check();
  }).catch(error => {
    if (signal.aborted) return;
    console.error("Squarelark offline setup failed", error);
    cancelCheck();
    setStatus("Offline setup failed. You can play online; stay connected and reload to retry.");
  });
  return () => {
    lifecycle.abort();
    cancelCheck();
  };
}

export default function OfflineStatus() {
  const [status, setStatus] = useState("Offline saving is available in the production build.");
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    return watchOffline(setStatus, setWaiting);
  }, []);
  return <aside className="frame" aria-label="Offline and installation" style={{ paddingBottom: 24 }}>
    <p role="status" data-testid="offline-status">{status}</p>
    {waiting && <p role="status">An update is ready. Finish and save, then close every Squarelark tab or installed window and reopen to use it. Your saved explorers stay on this device.</p>}
    <details><summary>Install and keep your explorers safe</summary>
      <p>If your browser offers Install app or Add to Home Screen in its menu, you can use that option. Otherwise keep playing in the browser. Installation controls vary; an install prompt is not guaranteed.</p>
      <p>Wait for &quot;Ready for offline play&quot; before disconnecting. Offline narration requires an installed local English voice; text is always available. Browser cleanup can remove downloads and progress. Use the grown-up backup controls to keep a copy.</p>
    </details>
  </aside>;
}
