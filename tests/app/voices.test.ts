import { afterEach, expect, test, vi } from "vitest";
import { chooseVoice, localVoices, readVoicePreference, resolveVoice } from "../../src/voices";

const us = { localService: true, lang: "en-US", name: "Robin", voiceURI: "local:us" };
const gb = { ...us, lang: "en-GB", voiceURI: "local:gb" };
const remote = { ...gb, localService: false };
const other = { ...us, lang: "engage" };

function device() {
  const voices = [remote, other, us, gb];
  const storage = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  };
  const getVoices = vi.fn(() => voices);
  vi.stubGlobal("window", { localStorage, speechSynthesis: { getVoices }, SpeechSynthesisUtterance: class {} });
  return { getVoices, localStorage, storage };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("AC-01/02: re-resolve a saved voice against local English voices, not a list index or remote twin", () => {
  const { getVoices, storage } = device();
  getVoices.mockReturnValueOnce([]);
  expect(localVoices().notice).toMatch(/No local English/);
  const { options } = localVoices();
  expect(options.map(option => option.label)).toEqual(["Robin (en-US)", "Robin (en-GB)"]);
  chooseVoice(options[1].id);
  expect([...storage.values()]).toEqual([options[1].id]);
  const saved = readVoicePreference().id;
  const replacement = { ...gb };
  getVoices.mockReturnValueOnce([remote, replacement, us]);
  expect(resolveVoice(localVoices(), saved).selected?.voice).toBe(replacement);
  const alternate = { ...us, lang: "EN-AU" };
  getVoices.mockReturnValueOnce([remote, alternate]);
  const fallback = resolveVoice(localVoices(), saved);
  expect(fallback.selected?.voice).toBe(alternate);
  expect(fallback.notice).toMatch(/unavailable.*Automatic/);
  getVoices.mockReturnValueOnce([remote]);
  expect(resolveVoice(localVoices(), saved).selected).toBeUndefined();
  expect(resolveVoice(localVoices(), readVoicePreference().id).selected?.voice).toBe(gb);
  chooseVoice("");
  expect(storage.size).toBe(0);
  expect(resolveVoice(localVoices(), readVoicePreference().id).selected?.voice).toBe(us);
});

test("AC-02: denied reads and failed writes report the limitation and allow a temporary choice", () => {
  const { localStorage } = device();
  const id = localVoices().options[1].id;
  vi.spyOn(localStorage, "getItem").mockImplementationOnce(() => { throw new DOMException("Blocked"); });
  expect(readVoicePreference()).toMatchObject({ id: "", notice: expect.stringMatching(/Automatic/) });
  vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => { throw new DOMException("Quota"); });
  expect(chooseVoice(id).notice).toMatch(/not saved/);
  expect(resolveVoice(localVoices(), readVoicePreference().id).selected?.voice).toBe(gb);
  expect(chooseVoice("")).toEqual({ id: "", notice: "" });
});

test("AC-03: failed discovery or missing speech never falls through to the system default", () => {
  const { getVoices } = device();
  getVoices.mockImplementationOnce(() => { throw new Error("Unavailable"); });
  expect(localVoices()).toMatchObject({ options: [], notice: expect.stringMatching(/check the voices/) });
  vi.stubGlobal("window", {});
  expect(localVoices()).toMatchObject({ options: [], notice: expect.stringMatching(/Audio/) });
});
