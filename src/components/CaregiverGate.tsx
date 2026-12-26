import { useLayoutEffect, useRef, useState, type ComponentType, type FormEvent, type MouseEvent } from "react";
import {
  currentGate, finishGate, gateKey, gateMessage, prepareGate, readGate, verifyGate, type PendingGate,
} from "../caregiverGate";
import { downloadBlob } from "../download";
import { PageTitle } from "./ExplorerPages";

export type GateControls = { lock: () => void; changePin: () => void; isCurrent: () => boolean };
type Props<T> = { onCancel: () => void; settings: ComponentType<T & GateControls>; settingsProps: T };
type Step = "setup" | "unlock" | "change" | "recover" | "save" | "blocked";
const titles: Record<Step, string> = {
  setup: "Grown-ups: set up a PIN", unlock: "Enter your caregiver PIN", change: "Change your PIN",
  recover: "Recover access", save: "Save your one-time recovery code", blocked: "Settings unavailable",
};

function locked() {
  try {
    const gate = readGate();
    return { gate, step: gate ? "unlock" as const : "setup" as const, message: "" };
  } catch (error) {
    return { gate: null, step: "blocked" as const, message: gateMessage(error) };
  }
}

export default function CaregiverGate<T>({ settings: Settings, settingsProps, onCancel }: Props<T>) {
  const [initial] = useState(locked);
  const [gate, setGate] = useState(initial.gate);
  const [step, setStep] = useState<Step>(initial.step);
  const [access, setAccess] = useState<AbortSignal>();
  const [pending, setPending] = useState<PendingGate>();
  const [error, setError] = useState(initial.message);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState(0);
  const session = useRef(new AbortController());
  const heading = useRef<HTMLHeadingElement>(null);
  const proof = useRef<HTMLInputElement>(null);
  const pin = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<"heading" | "field" | null>(null);

  // A later animation frame can steal the first edit or Enter from the new form.
  useLayoutEffect(() => {
    if (busy || !pendingFocus.current) return;
    const target = pendingFocus.current === "heading" ? heading.current : proof.current ?? pin.current;
    pendingFocus.current = null;
    target?.focus();
  });

  function lock(message = "") {
    session.current.abort();
    session.current = new AbortController();
    const next = locked();
    setGate(next.gate); setStep(next.step); setError(next.message || message);
    setAccess(undefined); setPending(undefined); setBusy(false); setSaved(false);
    setVersion(v => v + 1);
    pendingFocus.current = "heading";
  }

  useLayoutEffect(() => {
    if (session.current.signal.aborted) session.current = new AbortController();
    function hide() { lock(); }
    function visibility() { if (document.hidden) hide(); }
    function storage(event: StorageEvent) {
      if (event.key === gateKey || event.key === null) lock("Grown-up access changed in another tab. Start again.");
    }
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("storage", storage);
    return () => {
      session.current.abort();
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("storage", storage);
    };
  }, []);

  function advance(next: Step) {
    setError(""); setStep(next);
    pendingFocus.current = "heading";
  }

  async function downloadCard(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const link = event.currentTarget;
    try {
      // WebKit can bypass the offline service worker for a direct download.
      const response = await fetch(link.href);
      if (!response.ok) throw new Error("Card unavailable");
      const blank = await response.blob();
      if (link.isConnected) downloadBlob(blank, "recovery-card.svg");
    } catch {
      if (link.isConnected) setError("The blank card could not be downloaded. Try again or use a piece of paper.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || document.hidden) return;
    const { signal } = session.current;
    const input = proof.current?.value ?? "";
    const newPin = pin.current?.value ?? "";
    const repeated = confirm.current?.value ?? "";
    if (step !== "save") event.currentTarget.reset();
    setBusy(true); setError("");
    try {
      if (step === "unlock" && gate) {
        await verifyGate(gate, "pin", input, signal);
      } else if (step === "save" && pending) {
        const next = await finishGate(pending, saved, signal);
        if (signal.aborted) return;
        setGate(next); setPending(undefined); setSaved(false);
      } else {
        const next = await prepareGate(gate, newPin, repeated, signal,
          gate ? { kind: step === "recover" ? "recovery" : "pin", input } : undefined);
        if (signal.aborted) return;
        setPending(next); advance("save");
        return;
      }
      if (!signal.aborted) setAccess(signal);
    } catch (error) {
      if (!signal.aborted) {
        setError(gateMessage(error));
        pendingFocus.current = "field";
      }
    } finally { if (!signal.aborted) setBusy(false); }
  }

  function isCurrent() {
    if (!access || access.aborted || document.hidden) return false;
    try { return !!currentGate(gate, access); }
    catch (error) { lock(gateMessage(error)); return false; }
  }
  function changePin() {
    session.current.abort();
    session.current = new AbortController();
    setAccess(undefined); advance("change");
  }
  return <><PageTitle eyebrow="Behind the field guide" title="Grown-up area">
    {access ? "Manage this device’s explorers and their learning records." :
      "One caregiver PIN for all explorers in this browser. It discourages little taps, but doesn’t encrypt records or stop someone with device access."}
  </PageTitle>
    {access ? <Settings {...settingsProps} isCurrent={isCurrent} lock={() => lock()} changePin={changePin} /> :
      <form key={`${version}-${step}`} className="paper gate" autoComplete="off" onSubmit={submit}>
      <h2 tabIndex={-1} ref={heading}>{titles[step]}</h2>
      {step === "setup" && <p>A grown-up should do this first, before handing over the device. Anyone here can set the first PIN, even for existing explorers. Choose six digits you don’t use elsewhere.</p>}
      {(step === "setup" || step === "change" || step === "recover") && <>
        <p>Before you start, print a blank chess card or get some paper. You’ll write the {gate ? "replacement" : "one-time"} code by hand.</p>
        <a className="secondary" href="/recovery-card.svg" download onClick={downloadCard}>Download blank recovery card</a>
      </>}
      {step === "save" && pending ? <>
        <p>Shown only now. Copy all eight groups by hand onto {gate ? "a fresh card" : "your card"} or paper. Check each group. Don’t add your PIN.</p>
        <code className="recovery-code">{pending.code}</code>
        <p>Keep it private, away from this device. It isn’t in explorer backups.{gate && " Destroy the old card only after you finish."}</p>
        <label className="save-code"><input type="checkbox" checked={saved} disabled={busy}
          onChange={event => setSaved(event.target.checked)} /> I saved the recovery code separately</label>
      </> : step !== "blocked" && <>
        {step === "recover" && <>
          <label className="form-label" htmlFor="recovery">One-time recovery code</label>
          <input id="recovery" ref={proof} type="password" spellCheck={false} autoComplete="off" disabled={busy} />
        </>}
        {(step === "unlock" || step === "change") && <>
          <label className="form-label" htmlFor="current-pin">{step === "unlock" ? "Caregiver PIN" : "Current PIN"}</label>
          <input id="current-pin" ref={proof} type="password" inputMode="numeric" autoComplete="off" disabled={busy} />
        </>}
        {step !== "unlock" && <>
          <label className="form-label" htmlFor="new-pin">New PIN (six digits)</label>
          <input id="new-pin" ref={pin} type="password" inputMode="numeric" autoComplete="off" disabled={busy} />
          <label className="form-label" htmlFor="repeat-pin">Confirm new PIN</label>
          <input id="repeat-pin" ref={confirm} type="password" inputMode="numeric" autoComplete="off" disabled={busy} />
        </>}
      </>}
      {gate && step !== "unlock" && <p>Finishing replaces both the PIN and recovery code. Your explorers and progress stay the same.</p>}
      {step !== "blocked" && <p>If you lose both the PIN and recovery code, there is no in-app reset. Private browsing or clearing site data can erase settings and progress.</p>}
      {error && <p className="storage-warning" role="alert">{error}</p>}
      {busy && <p role="status">Checking…</p>}
      <div className="actions-row">
        {step !== "blocked" && <button type="submit" className="primary" disabled={busy || (step === "save" && !saved)}>
          {step === "unlock" ? "Open grown-up settings" : step === "save" ? "Finish and open settings" : "Continue"}</button>}
        {step === "unlock" && <button type="button" className="secondary" disabled={busy} onClick={() => advance("recover")}>Forgot PIN?</button>}
        <button type="button" className="text-action" onClick={() => {
          if (step === "change" || step === "recover" || (step === "save" && gate)) lock();
          else { session.current.abort(); onCancel(); }
        }}>Cancel</button>
      </div>
    </form>}
  </>;
}
