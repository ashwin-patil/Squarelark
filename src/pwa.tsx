"use client";

import { useEffect, useState } from "react";

export default function OfflineStatus() {
  const [status, setStatus] = useState("Offline saving is available in the production build.");
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    let alive = true;
    const say = (message: string) => { if (alive) setStatus(message); };
    if (!("serviceWorker" in navigator) || !window.isSecureContext) {
      say("Offline caching is unavailable here. Use this site online; installation needs HTTPS or localhost.");
      return;
    }
    async function check(registration: ServiceWorkerRegistration) {
      if (alive) setWaiting(!!registration.waiting);
      const worker = registration.active;
      if (!worker) return;
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => { channel.port1.close(); say("Offline readiness could not be confirmed. Stay online and reload to retry."); }, 8000);
      channel.port1.onmessage = event => {
        window.clearTimeout(timer);
        channel.port1.close();
        say(event.data?.ready ? "Ready for offline play on this device." : "Offline files are incomplete. Stay online and reload to retry.");
      };
      worker.postMessage("CACHE_STATUS", [channel.port2]);
    }
    say("Preparing offline play...");
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then(registration => {
      void check(registration);
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        installing?.addEventListener("statechange", () => {
          if (registration.waiting && alive) setWaiting(true);
          if (installing.state === "redundant" && !registration.active) say("Offline download failed. Stay online and reload to retry.");
          if (registration.active) void check(registration);
        });
      });
      void navigator.serviceWorker.ready.then(() => check(registration));
    }).catch(error => {
      console.error("Squarelark offline setup failed", error);
      say("Offline setup failed. You can play online; stay connected and reload to retry.");
    });
    return () => { alive = false; };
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
