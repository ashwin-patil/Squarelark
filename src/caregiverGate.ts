import { z } from "zod";

export const gateKey = "squarelark.caregiver";
const verifier = z.strictObject({
  salt: z.string().regex(/^[0-9a-f]{32}$/),
  tag: z.string().regex(/^[0-9a-f]{64}$/),
});
const record = z.strictObject({
  version: z.literal(1), pin: verifier, recovery: verifier,
  failures: z.int().min(0).max(2), retryAt: z.int().nonnegative(),
});
type Gate = z.infer<typeof record>;
export type PendingGate = { previous: Gate | null; next: Gate; code: string };

class GateError extends Error {}
const changed = "Grown-up access changed. Close settings and try again.";
const unavailable = "Grown-up settings are locked. This browser needs secure local storage, Web Crypto and Web Locks. Check browser permissions and try again. Do not clear site data.";

export function gateMessage(error: unknown) {
  return error instanceof GateError ? error.message : unavailable;
}

export function readGate(): Gate | null {
  if (!globalThis.crypto?.subtle || !globalThis.navigator?.locks?.request) throw new GateError(unavailable);
  const raw = localStorage.getItem(gateKey);
  if (raw === null) return null;
  return record.parse(JSON.parse(raw));
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

function randomHex() {
  return hex(crypto.getRandomValues(new Uint8Array(16)));
}

const encoder = new TextEncoder();
const purpose = encoder.encode("Squarelark caregiver v1");

async function derive(secret: string, salt: string) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600_000, salt: encoder.encode(salt) }, material,
    { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign", "verify"],
  );
}

async function createVerifier(secret: string) {
  const salt = randomHex();
  const key = await derive(secret, salt);
  return { salt, tag: hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, purpose))) };
}

export function currentGate(previous: Gate | null, signal: AbortSignal) {
  signal.throwIfAborted();
  const saved = readGate();
  if (saved?.pin.tag !== previous?.pin.tag || saved?.recovery.tag !== previous?.recovery.tag) throw new GateError(changed);
  return saved;
}

function write(next: Gate) {
  const value = JSON.stringify(next);
  localStorage.setItem(gateKey, value);
  if (localStorage.getItem(gateKey) !== value) throw new GateError(unavailable);
}

function checkDelay(saved: Gate) {
  const seconds = Math.ceil((saved.retryAt - Date.now()) / 1000);
  if (seconds > 0) throw new GateError(`Too many tries. Wait ${seconds} seconds before trying again.`);
}

export async function verifyGate(previous: Gate, kind: "pin" | "recovery", input: string, signal: AbortSignal) {
  const secret = kind === "pin" ? input : input.replace(/[\s-]/g, "").toLowerCase();
  if (kind === "pin" && !/^\d{6}$/.test(secret)) throw new GateError("Enter all six PIN digits.");
  if (kind === "recovery" && !/^[0-9a-f]{32}$/.test(secret)) throw new GateError("Enter the full recovery code, including all eight groups.");
  return navigator.locks.request(gateKey, { signal }, async () => {
    const saved = currentGate(previous, signal);
    if (!saved) throw new GateError(changed);
    checkDelay(saved);
    const { salt, tag } = saved[kind];
    const key = await derive(secret, salt);
    const signature = Uint8Array.from(tag.match(/../g)!, pair => parseInt(pair, 16));
    const valid = await crypto.subtle.verify("HMAC", key, signature, purpose);
    currentGate(saved, signal);
    if (!valid) {
      const failures = (saved.failures + 1) % 3;
      const next = { ...saved, failures, retryAt: failures ? 0 : Date.now() + 30_000 };
      write(next);
      checkDelay(next);
      throw new GateError(kind === "pin" ? "That PIN did not match. Try again." : "That recovery code did not match. Check the latest saved code.");
    }
    if (saved.failures || saved.retryAt) write({ ...saved, failures: 0, retryAt: 0 });
  });
}

export async function prepareGate(previous: Gate | null, pin: string, confirmation: string, signal: AbortSignal,
  proof?: { kind: "pin" | "recovery"; input: string }): Promise<PendingGate> {
  if (!/^\d{6}$/.test(pin)) throw new GateError("Choose a PIN of exactly six digits.");
  if (pin !== confirmation) throw new GateError("The PINs do not match. Enter both again.");
  if (previous) {
    if (!proof) throw new GateError("Enter your current PIN or recovery code.");
    await verifyGate(previous, proof.kind, proof.input, signal);
    if (proof.kind === "pin" && proof.input === pin) throw new GateError("Choose a different new PIN.");
  }
  const code = randomHex();
  const [pinVerifier, recovery] = await Promise.all([createVerifier(pin), createVerifier(code)]);
  currentGate(previous, signal);
  return { previous, next: { version: 1, pin: pinVerifier, recovery, failures: 0, retryAt: 0 },
    code: code.match(/.{4}/g)!.join("-").toUpperCase() };
}

export async function finishGate(pending: PendingGate, confirmed: boolean, signal: AbortSignal) {
  if (!confirmed) throw new GateError("Save the recovery code separately and confirm before continuing.");
  // The old PIN and code remain valid until the single, revision-checked replacement.
  return navigator.locks.request(gateKey, { signal }, () => {
    const saved = currentGate(pending.previous, signal);
    if (saved) checkDelay(saved);
    write(pending.next);
    return pending.next;
  });
}
