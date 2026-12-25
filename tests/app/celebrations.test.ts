import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { celebrationsFor, currentStreakFor } from "../../src/celebrations";
import {
  createProfile, deleteProfile, exportBackup, importBackup, loadLearning, resetProfile, saveEvent, saveLearning, savePrizeViewed,
  type LearningState, type RecordInput,
} from "../../src/learning";
import { seedProgress, saves } from "../fixtures/progress";
import { explorer, play, returning, start, visit } from "../fixtures/recall";

const solve = (id: string, localTime = `${start}T12:00:00`, options: Partial<RecordInput> = {}): RecordInput => ({
  id, activityId: "knight-01", sessionId: "visit", outcome: "completed", assistance: "independent",
  now: new Date(localTime), ...options,
});
const active = (state: LearningState) => state.profiles.find(p => p.id === state.activeId)!;
const save = async (state: LearningState, input: RecordInput) => (await saveEvent(state, active(state).id, input)).state;
const rewards = (state: LearningState) => celebrationsFor(active(state));

describe("#119 AC-02: current practice streak", () => {
  it("counts child dates once, through yesterday, ignoring future entries and parent-only days", () => {
    let state = explorer();
    expect(currentStreakFor(active(state), start)).toBe(0);
    state = play(state, "knight-01", returning, { outcome: "illegal-move" });
    state = play(state, "knight-01", returning, { assistance: "hinted" });
    state = play(state, "piece-04", visit, { outcome: "wrong-answer" });
    state = play(state, "parent-vision-a4", { ...visit, today: "2028-03-01" }, { visionMode: "parent" });
    state = play(state, "piece-01", { ...visit, today: "2028-03-04" });
    const profile = active(state);
    expect(currentStreakFor(profile, "2028-02-27")).toBe(0);
    expect(currentStreakFor(profile, start)).toBe(1);
    expect(currentStreakFor(profile, returning.today)).toBe(2);
    expect(currentStreakFor(profile, "2028-03-01")).toBe(2);
    expect(currentStreakFor(profile, "2028-03-02")).toBe(0);
    expect(currentStreakFor(profile, "2028-03-04")).toBe(1);
    expect(rewards(state).bestStreak).toBe(2);
    expect(rewards(state).dailyPrizes.map(p => p.localDate)).toEqual([returning.today, "2028-03-04"]);
  });

  it.each([
    ["2028-03-11", "2028-03-12", 480, 420],
    ["2028-11-04", "2028-11-05", 420, 480],
  ] as const)("uses recorded calendar dates across DST starting %s", (first, second, before, after) => {
    const profile = active(play(play(explorer(), "piece-01"), "piece-02"));
    profile.history = profile.history.map((event, index) => {
      const localDate = index ? second : first, timezoneOffset = index ? after : before;
      const timestamp = new Date(Date.parse(`${localDate}T23:30:00Z`) + timezoneOffset * 60_000).toISOString();
      return { ...event, localDate, timezoneOffset, timestamp };
    });
    expect(currentStreakFor(profile, second)).toBe(2);
  });
});

describe("SQ-15 AC-01: daily prizes and personal best", () => {
  beforeEach(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("squarelark");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it("counts the first helped solve, not a miss, parent drill, repeated solve or duplicate delivery", async () => {
    let state = await saveLearning(explorer());
    state = await save(state, solve("miss", undefined, { outcome: "illegal-move" }));
    state = await save(state, solve("parent", undefined, {
      activityId: "parent-vision-a4", visionMode: "parent",
    }));
    expect(rewards(state)).toEqual({ bestStreak: 1, dailyPrizes: [], unviewedPrizes: [] });

    const first = solve("first", undefined, { assistance: "demonstrated" });
    state = await save(state, first);
    const earned = rewards(state);
    expect(earned.bestStreak).toBe(1);
    expect(earned.dailyPrizes).toEqual([
      expect.objectContaining({ localDate: start, eventId: "first" }),
    ]);
    expect(await save(state, first)).toEqual(state);
    await save(state, solve("again"));
    expect(rewards(await loadLearning())).toEqual(earned);
  });

  it("counts child practice even without a solve, but not a grown-up drill, toward the best streak", async () => {
    let state = await saveLearning(explorer());
    state = await save(state, solve("parent", "2028-03-01T10:00:00", {
      activityId: "parent-vision-a4", visionMode: "parent",
    }));
    expect(rewards(state).bestStreak).toBe(0);
    state = await save(state, solve("solved", `${returning.today}T10:00:00`));
    state = await save(state, solve("practice", `${start}T10:00:00`, { outcome: "illegal-move" }));
    expect(rewards(state).bestStreak).toBe(2);
    expect(rewards(state).dailyPrizes.map(prize => prize.eventId)).toEqual(["solved"]);
  });

  it("keeps an interrupted reveal pending until acknowledged without removing the earned prize", async () => {
    const saved = await save(await saveLearning(explorer()), solve("first"));
    const earned = rewards(saved).dailyPrizes[0];
    expect(rewards(await loadLearning()).unviewedPrizes).toEqual([earned]);

    const later = await save(saved, solve("next", `${returning.today}T09:00:00`));
    const next = rewards(later).dailyPrizes[1];
    expect(rewards(later)).toMatchObject({ dailyPrizes: [earned, next], unviewedPrizes: [earned, next] });
    const viewed = await savePrizeViewed(later, active(later).id, earned.id, active(later).journey.resetId);
    expect(await savePrizeViewed(viewed, active(viewed).id, earned.id, active(viewed).journey.resetId)).toEqual(viewed);
    expect(rewards(await loadLearning())).toEqual({
      bestStreak: 2, dailyPrizes: [earned, next], unviewedPrizes: [next],
    });
  });

  it("uses the saved local date across leap day midnight and keeps the best and prizes after a break", async () => {
    let state = await saveLearning(explorer());
    state = await save(state, solve("before", `${start}T23:59:59`));
    state = await save(state, solve("after", `${returning.today}T00:00:01`));
    state = await save(state, solve("march", "2028-03-01T10:00:00"));
    const beforeBreak = rewards(state);
    expect(beforeBreak.bestStreak).toBe(3);
    expect(beforeBreak.dailyPrizes.map(p => p.localDate)).toEqual([start, returning.today, "2028-03-01"]);
    expect(new Set(beforeBreak.dailyPrizes.map(p => p.cosmeticId)).size).toBe(3);
    expect(rewards(await loadLearning())).toEqual(beforeBreak);

    state = await save(state, solve("return", "2028-03-10T12:00:00"));
    expect(rewards(state).bestStreak).toBe(3);
    expect(rewards(state).unviewedPrizes).toEqual(rewards(state).dailyPrizes);
    expect(rewards(state).dailyPrizes.slice(0, 3)).toEqual(beforeBreak.dailyPrizes);
    state = await save(state, solve("clock-back", `${start}T01:00:00`));
    expect(rewards(state).dailyPrizes[0]).toEqual(beforeBreak.dailyPrizes[0]);
  });

  it("does not award anything for a failed solve write; retry commits one prize", async () => {
    const state = await saveLearning(explorer());
    const input = solve("retry");
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try { await expect(save(state, input)).rejects.toMatchObject({ name: "QuotaExceededError" }); }
    finally { put.mockRestore(); }
    expect(rewards(await loadLearning())).toEqual({ bestStreak: 0, dailyPrizes: [], unviewedPrizes: [] });
    const saved = await save(state, input);
    expect(rewards(saved).dailyPrizes).toEqual([expect.objectContaining({ eventId: input.id })]);
  });

  it("keeps profiles separate and rebuilds earned prizes from a restored backup after reset", async () => {
    let state = await save(await saveLearning(explorer()), solve("same-attempt-id"));
    const first = active(state);
    const firstRewards = celebrationsFor(first);
    const firstPrize = firstRewards.dailyPrizes[0];
    state = await savePrizeViewed(state, first.id, firstPrize.id, first.journey.resetId);
    state = await saveLearning(createProfile(state, "Fern", "frog"));
    state = await save(state, solve("same-attempt-id"));
    const second = active(state);
    const secondRewards = celebrationsFor(second);
    expect(secondRewards.dailyPrizes[0].cosmeticId).toBe(firstRewards.dailyPrizes[0].cosmeticId);
    await expect(savePrizeViewed(state, second.id, firstPrize.id, second.journey.resetId)).rejects.toThrow(/earned/i);

    const backup = exportBackup(state);
    state = await savePrizeViewed(state, second.id, secondRewards.dailyPrizes[0].id, second.journey.resetId);
    state = await saveLearning(resetProfile(state, first.id));
    expect(celebrationsFor(state.profiles.find(p => p.id === first.id)!)).toEqual({
      bestStreak: 0, dailyPrizes: [], unviewedPrizes: [],
    });
    expect(rewards(state).unviewedPrizes).toEqual([]);
    state = await saveLearning(deleteProfile(state, first.id));
    expect(state.profiles.map(p => p.id)).toEqual([second.id]);
    expect(rewards(state).unviewedPrizes).toEqual([]);
    await saveLearning(importBackup(backup, state.revision), { replaceProfiles: true });
    const restored = await loadLearning();
    expect(celebrationsFor(restored.profiles.find(p => p.id === first.id)!)).toEqual({
      ...firstRewards, unviewedPrizes: [],
    });
    expect(rewards(restored)).toEqual(secondRewards);
  });

  it("rejects forged or duplicate receipts and preserves an explicitly unviewed prize in a new backup", async () => {
    const state = await save(await saveLearning(explorer()), solve("first"));
    const backup = exportBackup(state);
    expect(JSON.parse(backup).state.profiles[0].viewedPrizeIds).toEqual([]);
    expect(rewards(importBackup(backup, state.revision))).toEqual(rewards(state));
    const earned = rewards(state).dailyPrizes[0];
    for (const ids of [["unknown"], [earned.id, earned.id]]) {
      const envelope = JSON.parse(backup);
      envelope.state.profiles[0].viewedPrizeIds = ids;
      expect(() => importBackup(JSON.stringify(envelope), state.revision)).toThrow(/daily prize receipt/i);
    }
  });

  it("fills the sticker book without pending reveals on v7 upgrade and does not award that day twice", async () => {
    let state = await save(await saveLearning(explorer()), solve("historical"));
    const earned = rewards(state).dailyPrizes[0];
    const legacy = JSON.parse(exportBackup(state));
    delete legacy.state.profiles[0].viewedPrizeIds;
    await seedProgress(legacy.state);
    state = await loadLearning();
    expect(rewards(state)).toEqual({ bestStreak: 1, dailyPrizes: [earned], unviewedPrizes: [] });
    expect(rewards(importBackup(JSON.stringify(legacy), state.revision))).toEqual(rewards(state));
    state = await save(state, solve("same-day"));
    expect(rewards(state)).toEqual({ bestStreak: 1, dailyPrizes: [earned], unviewedPrizes: [] });
    state = await save(state, solve("next-day", `${returning.today}T09:00:00`));
    expect(rewards(importBackup(exportBackup(state), state.revision)).unviewedPrizes.map(p => p.eventId)).toEqual(["next-day"]);
  });

  it("backfills legacy dated solves without inventing prizes for undated completions", () => {
    for (const [legacy, count] of [[saves.v1, 0], [saves.v2, 1]] as const) {
      const backup = JSON.stringify({ format: "squarelark-backup", version: 1, state: legacy });
      for (const profile of importBackup(backup, 0).profiles) {
        expect(celebrationsFor(profile).dailyPrizes).toHaveLength(count);
        expect(celebrationsFor(profile).unviewedPrizes).toEqual([]);
      }
    }
  });

  it("keeps a failed acknowledgement pending, then allows a retry but rejects stale tabs", async () => {
    const state = await save(await saveLearning(explorer()), solve("first"));
    const p = active(state), prize = rewards(state).dailyPrizes[0];
    const acknowledge = (current: LearningState) => savePrizeViewed(current, p.id, prize.id, p.journey.resetId);
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    try { await expect(acknowledge(state)).rejects.toMatchObject({ name: "QuotaExceededError" }); }
    finally { put.mockRestore(); }
    expect(rewards(await loadLearning()).unviewedPrizes).toEqual([prize]);
    const saved = await acknowledge(state);
    await expect(acknowledge(state)).rejects.toThrow(/another tab/i);
    expect(await acknowledge(saved)).toEqual(saved);
  });

  it.each(["reset", "restore"] as const)("rejects an old reveal after %s even with the latest revision and same prize ID", async operation => {
    const input = solve("first");
    const original = await save(await saveLearning(explorer()), input);
    const profile = active(original), prize = rewards(original).dailyPrizes[0];
    const replacement = operation === "reset"
      ? await save(await saveLearning(resetProfile(original, profile.id)), input)
      : await saveLearning(importBackup(exportBackup(original), original.revision), { replaceProfiles: true });
    expect(rewards(replacement).unviewedPrizes.map(p => p.id)).toEqual([prize.id]);
    await expect(savePrizeViewed(replacement, profile.id, prize.id, profile.journey.resetId)).rejects.toThrow(/changed/i);
    expect(await loadLearning()).toEqual(replacement);
    const saved = await savePrizeViewed(replacement, profile.id, prize.id, active(replacement).journey.resetId);
    expect(rewards(saved).unviewedPrizes).toEqual([]);
  });
});
