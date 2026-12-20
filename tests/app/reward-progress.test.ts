import "fake-indexeddb/auto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { celebrationsFor } from "../../src/celebrations";
import { DailySticker } from "../../src/components/DailySticker";
import { visionCatalog, worldDefinitions } from "../../src/engine";
import { beginVision, ensureDailyPuzzles, saveEvent, saveLearning } from "../../src/learning";
import { acceptedLessonAwards, castleProgress, rewardMoment } from "../../src/rewardProgress";
import { awardDetails, rankProgressFor } from "../../src/stars";
import { explorer, play, returning, start, visit } from "../fixtures/recall";

describe("SQ-15 AC-02: display saved reward changes", () => {
  it("reports the committed delta, and does not advertise an older prize on duplicate or later solves", async () => {
    let saved = await saveLearning(explorer());
    const id = saved.activeId!;
    const input = {
      id: "first", activityId: "knight-01", sessionId: "visit", outcome: "completed", assistance: "hinted",
      now: new Date(`${start}T12:00:00`),
    } as const;
    const first = await saveEvent(saved, id, input);
    const before = saved.profiles[0], after = first.state.profiles[0];
    expect(acceptedLessonAwards(before, after, input.id, first.newAwards)).toMatchObject({
      knightKeepsake: true, stars: 5, prize: { eventId: input.id },
      rankProgress: { rank: "Little Explorer", remaining: 45 },
      bestStreak: 1, newTower: "Movement Forest", world: { id: "jumps", explored: 1 },
    });
    const duplicate = await saveEvent(first.state, id, input);
    expect(acceptedLessonAwards(after, duplicate.state.profiles[0], input.id, duplicate.newAwards)).toBeNull();
    saved = first.state;
    const next = await saveEvent(saved, id, { ...input, id: "repeat" });
    expect(acceptedLessonAwards(after, next.state.profiles[0], "repeat", next.newAwards)).toMatchObject({
      knightKeepsake: false, stars: 0, prize: undefined, rankProgress: undefined, bestStreak: undefined, newTower: undefined, world: undefined,
    });
  });

  it("shows a real rank change and separate worlds without turning them into extra trail towers", () => {
    const state = play(play(explorer(), "fork-01"), "fork-02");
    const before = state.profiles[0], after = play(state, "fork-03", returning).profiles[0];
    const awards = acceptedLessonAwards(before, after, after.history.at(-1)!.id, awardDetails(after, before.stars.awards.length));
    expect(awards).toMatchObject({ newRank: "Pawn Pioneer", rankProgress: { rank: "Pawn Pioneer" }, badgeIds: ["fork"] });
    expect(rewardMoment(awards)).toBe("award");
    const profile = play(play(explorer(), "rook-01"), "knight-01").profiles[0];
    expect(castleProgress(profile).towers).toEqual(["Movement Forest"]);
    expect(castleProgress(profile).worlds.filter(w => w.explored > 0).map(w => [w.id, w.explored])).toEqual([
      ["lines", 1], ["jumps", 1],
    ]);
  });

  it("celebrates only a comeback in the current visit and distinguishes larger completion moments", () => {
    const miss = play(explorer(), "piece-04", visit, { outcome: "wrong-answer" });
    const result = (state: ReturnType<typeof explorer>, session = visit) => {
      const before = state.profiles[0], after = play(state, "piece-04", session).profiles[0];
      return acceptedLessonAwards(before, after, after.history.at(-1)!.id, awardDetails(after, before.stars.awards.length));
    };
    const comeback = result(miss);
    expect(comeback).toMatchObject({ stars: 10, comeback: true });
    expect(rewardMoment(comeback)).toBe("comeback");
    expect(rewardMoment(result(miss, returning))).toBe("correct");
    expect(rewardMoment(result(play(miss, "piece-04")))).toBe("correct");
    expect(rewardMoment(comeback, "outing")).toBe("outing");
    if (!comeback?.world) throw new Error("Expected the pawn board's world");
    const worldFinish = { ...comeback, world: { ...comeback.world, explored: comeback.world.total } };
    expect(rewardMoment(worldFinish)).toBe("world");
    expect(rewardMoment(worldFinish, "journey")).toBe("journey");
  });

  it("uses the current rank floor and the next ledger threshold, with no next rank at the top", () => {
    expect(rankProgressFor(85)).toEqual({ rank: "Pawn Pioneer", floor: 50, next: { rank: "Rook Ranger", minimum: 150 } });
    expect(rankProgressFor(2500)).toEqual({ rank: "Squarelark Champion", floor: 2500, next: undefined });
  });

  it("adds child Vision boards to Vision Valley without adding adult targets or trail towers", () => {
    let state = play(explorer(), "notation-pawns-01");
    const profileId = state.activeId!;
    const notationCount = worldDefinitions.find(w => w.id === "vision")!.activities.length;
    state = beginVision(state, profileId);
    const before = state.profiles[0];
    state = play(state, "vision-a4", visit, { visionRoundId: state.profiles[0].vision.round!.id, visionMode: "round" });
    const first = state.profiles[0], parent = play(state, "parent-vision-a4", visit, { visionMode: "parent" }).profiles[0];
    expect(acceptedLessonAwards(before, first, first.history.at(-1)!.id, [])?.world).toMatchObject({ id: "vision", explored: 2 });
    expect(acceptedLessonAwards(first, parent, parent.history.at(-1)!.id, [])).toBeNull();
    const progress = castleProgress(parent);
    expect(progress.worlds.find(w => w.id === "vision")).toMatchObject({ explored: 2, total: notationCount + visionCatalog.length });
    expect(progress.towers).toEqual(castleProgress(before).towers);
  });

  it("shows the named daily bonus only on the accepted final puzzle", () => {
    let state = explorer();
    state = ensureDailyPuzzles(state, state.activeId!, start);
    const set = state.profiles[0].puzzles![start];
    for (const position of [0, 1, 2] as const) {
      const before = state.profiles[0];
      state = play(state, set.steps[position].activityId, undefined, { puzzle: { day: start, position } });
      const after = state.profiles[0], event = after.history.at(-1)!;
      const awards = awardDetails(after, before.stars.awards.length);
      expect(acceptedLessonAwards(before, after, event.id, awards)?.bonuses).toEqual(
        position === 2 ? [{ reason: "daily-set", points: 15 }] : [],
      );
    }
    const saved = state.profiles[0];
    expect(acceptedLessonAwards(saved, saved, saved.history.at(-1)!.id, [])).toBeNull();
  });

  it("renders a new sticker as readable text and a keyboard action without acknowledging it on arrival", () => {
    const prize = celebrationsFor(play(explorer(), "knight-01").profiles[0]).dailyPrizes[0];
    const onViewed = vi.fn(async () => true);
    const onArrival = renderToStaticMarkup(createElement(DailySticker, { prize, onViewed, compact: true }));
    expect(onArrival).toContain('aria-label="Reveal daily sticker"');
    expect(onArrival).not.toContain("Castle flag");
    expect(onArrival).not.toContain("Close sticker");
    const inBook = renderToStaticMarkup(createElement(DailySticker, { prize, onViewed }));
    expect(inBook).toContain(`aria-label="Open sticker earned ${start}"`);
    expect(inBook).not.toContain("Castle flag");
    const viewed = renderToStaticMarkup(createElement(DailySticker, { prize, onViewed, viewed: true }));
    expect(viewed).toContain("Castle flag");
    expect(viewed).not.toContain("Close sticker");
    expect(onViewed).not.toHaveBeenCalled();
  });
});
