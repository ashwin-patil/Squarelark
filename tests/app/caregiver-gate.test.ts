import { randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { finishGate, gateKey, gateMessage, prepareGate, readGate, verifyGate } from "../../src/caregiverGate";
import { createProfile, deleteProfile, exportBackup, importBackup, resetProfile, starsFor } from "../../src/learning";
import { explorer, play, start } from "../fixtures/recall";

const pin = () => String(randomInt(1_000_000)).padStart(6, "0");
const different = (value: string) => `${(Number(value[0]) + 1) % 10}${value.slice(1)}`;
const signal = new AbortController().signal;
const data = new Map<string, string>();
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => data.set(key, value),
};

beforeEach(() => {
  data.clear();
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("navigator", { locks: { request: (_: string, options: { signal: AbortSignal }, run: () => unknown) => {
    options.signal.throwIfAborted();
    return run();
  } } });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("device caregiver gate (#124)", () => {
  it("AC-01/03: the printable card has eight blank groups and no code, PIN, scripts or outside resources", async () => {
    const card = await readFile("public/recovery-card.svg", "utf8");
    expect(card.match(/<use href="#group"/g)?.length).toBe(8);
    const words = card.replace(/<[^>]+>/g, " ");
    expect(/\b\d{6}\b|(?:[0-9a-f]{4}[-\s]*){8}/i.test(words)).toBe(false);
    expect(/<script|<foreignObject|<image|\bon\w+\s*=|href="(?!#)|url\((?!#)/i.test(card)).toBe(false);
  });

  it("AC-01: validates both entries and requires separate acknowledgement before any write", async () => {
    const first = pin();
    await expect(prepareGate(null, first.slice(1), first, signal)).rejects.toThrow(/six digits/);
    await expect(prepareGate(null, first, different(first), signal)).rejects.toThrow(/do not match/);
    const draft = await prepareGate(null, first, first, signal);
    await expect(finishGate(draft, false, signal)).rejects.toThrow(/separately/);
    expect(readGate()).toBeNull();
    const cancelled = new AbortController();
    cancelled.abort();
    await expect(finishGate(draft, true, cancelled.signal)).rejects.toThrow();
    expect(readGate()).toBeNull();
    const gate = await finishGate(draft, true, signal);
    expect(gate.pin.salt === gate.recovery.salt).toBe(false);
    const stored = data.get(gateKey)!;
    expect(stored.includes(JSON.stringify(first)) || stored.includes(draft.code) ||
      stored.includes(draft.code.replaceAll("-", "").toLowerCase())).toBe(false);
    await verifyGate(readGate()!, "pin", first, signal);
  });

  it("AC-01: incomplete and repeated failures never open settings; cooldown spans reads and both methods", async () => {
    const first = pin();
    const draft = await prepareGate(null, first, first, signal);
    const gate = await finishGate(draft, true, signal);
    await expect(verifyGate(gate, "pin", first.slice(1), signal)).rejects.toThrow(/six/);
    await expect(verifyGate(gate, "recovery", "", signal)).rejects.toThrow(/full/);
    for (let i = 0; i < 2; i++) await expect(verifyGate(gate, "pin", different(first), signal)).rejects.toThrow(/did not match/);
    await expect(verifyGate(gate, "pin", different(first), signal)).rejects.toThrow(/Too many/);
    await expect(verifyGate(readGate()!, "pin", first, signal)).rejects.toThrow(/Wait/);
    await expect(verifyGate(readGate()!, "recovery", draft.code, signal)).rejects.toThrow(/Wait/);
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 31_000);
    await verifyGate(readGate()!, "pin", first, signal);
    expect(readGate()?.retryAt).toBe(0);
  });

  it("AC-02: refuses missing capabilities, damaged records and failed writes rather than starting over", async () => {
    const first = pin();
    const draft = await prepareGate(null, first, first, signal);
    const gate = await finishGate(draft, true, signal);
    const next = different(first);
    const replacement = await prepareGate(gate, next, next, signal, { kind: "pin", input: first });
    vi.spyOn(storage, "setItem").mockImplementationOnce(() => { throw new DOMException("Write denied"); });
    await expect(finishGate(replacement, true, signal)).rejects.toThrow(/denied/);
    await verifyGate(readGate()!, "pin", first, signal);
    data.set(gateKey, "{}");
    expect(readGate).toThrow();
    vi.spyOn(storage, "getItem").mockImplementationOnce(() => { throw new DOMException("Read denied"); });
    expect(readGate).toThrow(/denied/);
    expect(gateMessage(new Error("Read denied"))).not.toContain("Read denied");
    data.clear();
    vi.stubGlobal("navigator", {});
    expect(readGate).toThrow(/Web Locks/);
    vi.stubGlobal("navigator", { locks: { request: vi.fn() } });
    vi.stubGlobal("crypto", {});
    expect(readGate).toThrow(/Web Crypto/);
  });

  it("AC-02/03: stale setup and recovery cannot replace a newly committed PIN or reuse the consumed code", async () => {
    const first = pin(), next = different(first);
    const draft = await prepareGate(null, first, first, signal);
    const gate = await finishGate(draft, true, signal);
    await expect(finishGate(draft, true, signal)).rejects.toThrow(/changed/);
    const proof = { kind: "recovery" as const, input: draft.code.toLowerCase().replaceAll("-", " ") };
    const replacement = await prepareGate(gate, next, next, signal, proof);
    const stale = await prepareGate(gate, first, first, signal, proof);
    const recovered = await finishGate(replacement, true, signal);
    await expect(finishGate(stale, true, signal)).rejects.toThrow(/changed/);
    await expect(verifyGate(gate, "pin", first, signal)).rejects.toThrow(/changed/);
    await expect(verifyGate(recovered, "pin", first, signal)).rejects.toThrow(/did not match/);
    await expect(verifyGate(recovered, "recovery", draft.code, signal)).rejects.toThrow(/did not match/);
    await verifyGate(recovered, "recovery", replacement.code, signal);
    await verifyGate(readGate()!, "pin", next, signal);
  });

  it("AC-02/03: change requires the current PIN; reset, deletion and restore never carry or replace device access", async () => {
    const progress = createProfile(play(explorer(), "piece-01"), "Fern", "frog");
    const before = exportBackup(progress);
    const first = pin(), next = different(first);
    const draft = await prepareGate(null, first, first, signal);
    const gate = await finishGate(draft, true, signal);
    await expect(prepareGate(gate, next, next, signal, { kind: "pin", input: next })).rejects.toThrow(/did not match/);
    const replacement = await prepareGate(gate, next, next, signal, { kind: "pin", input: first });
    await finishGate(replacement, true, signal);
    const saved = data.get(gateKey);
    expect(exportBackup(progress) === before).toBe(true);
    const reduced = deleteProfile(resetProfile(progress, progress.profiles[0].id), progress.activeId!);
    const restored = importBackup(before, reduced.revision);
    expect(restored.profiles).toEqual(progress.profiles);
    expect(starsFor(restored.profiles[0], start).lifetime).toBeGreaterThan(0);
    expect(data.get(gateKey) === saved).toBe(true);
    await expect(verifyGate(readGate()!, "pin", first, signal)).rejects.toThrow(/did not match/);
    await verifyGate(readGate()!, "pin", next, signal);
  });
});
