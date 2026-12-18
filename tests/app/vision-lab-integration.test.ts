import { describe, expect, it } from "vitest";
import { dailyPuzzleSetFor } from "../../src/dailyPuzzles";
import { isVision, missionById } from "../../src/engine";
import { beginVision, createProfile, ensureDailyPuzzles, exportBackup, importBackup, puzzleHelp, retainHelp, updateProfile } from "../../src/learning";
import { recallFor } from "../../src/recall";
import { explorer, play, returning, start, visit } from "../fixtures/recall";

const rook = "vision-lab-rebuild-01";
const pair = "vision-lab-rebuild-02";
const trio = "vision-lab-rebuild-03";
const later = { today: "2028-03-05", sessionId: "later" };

describe("SQ-18: Vision Lab registry, saved evidence and recommendations", () => {
  it("uses the registered lesson and saves profile-scoped help and outcomes without touching the four-marker round", () => {
    let state = explorer();
    const owner = state.activeId!;
    state = beginVision(state, owner);
    state = play(state, "vision-a4", visit, { visionRoundId: state.profiles[0].vision.round?.id });
    const round = state.profiles[0].vision.round;
    expect(missionById(rook)).toMatchObject({ kind: "vision-lab", card: { id: rook } });
    expect(isVision(rook)).toBe(false);
    state = play(state, rook, visit, { outcome: "wrong-answer" });
    state = retainHelp(state, owner, rook, "hinted");
    const other = createProfile(state, "Another scout", "fox");
    expect(other.profiles.find(profile => profile.id === other.activeId)?.pendingHelp).toEqual({});
    const restored = importBackup(exportBackup(state), state.revision);
    expect(restored.profiles[0].pendingHelp[rook]).toBe("hinted");
    state = play(restored, rook);
    state = play(state, pair);
    const before = state.profiles[0];
    expect(before.history.slice(-3).map(event => [event.activityId, event.diagnostic, event.assistance, event.vision])).toEqual([
      [rook, "wrong-answer", "independent", undefined], [rook, "solved", "hinted", undefined],
      [pair, "solved", "independent", undefined],
    ]);
    expect(before.history.at(-1)?.skills).toEqual(["vision-lab-rebuild"]);
    expect(before.vision.round).toEqual(round);
    expect(before.pendingHelp[rook]).toBeUndefined();
    expect(() => play(state, pair, visit, { visionRoundId: round?.id })).toThrow(/vision round/i);
    expect(() => play(state, pair, visit, { outcome: "illegal-move" })).toThrow(/invalid attempt diagnostic/i);
    expect(() => play(updateProfile(state, owner, p => ({ ...p, settings: { ...p.settings, paused: true } })), pair)).toThrow(/paused/i);
  });

  it("suggests the relevant Lab board on a return without jumping ahead after a first-board miss", () => {
    const missed = play(explorer(), rook, visit, { outcome: "wrong-answer" });
    const { queue } = recallFor(missed.profiles[0], returning);
    expect(queue).toMatchObject([{ activityId: rook, conceptId: "vision.memory", reason: { kind: "retry" } }]);
    expect(dailyPuzzleSetFor(missed.profiles[0], {}, returning.today).steps[1])
      .toMatchObject({ activityId: rook, purpose: "detective" });
  });

  it("revisits the pawn diagonal guard rather than treating rook defense as equivalent", () => {
    const pawn = "vision-lab-defender-02";
    const missed = play(explorer(), pawn, visit, { outcome: "wrong-answer" });
    expect(recallFor(missed.profiles[0], returning).queue)
      .toMatchObject([{ activityId: pawn, reason: { kind: "retry" } }]);
    expect(dailyPuzzleSetFor(missed.profiles[0], {}, returning.today).steps[1])
      .toMatchObject({ activityId: pawn, purpose: "detective" });
  });

  it("uses the board that caused a due retry even if the latest Lab board taught a different rule", () => {
    const pawn = "vision-lab-defender-02";
    let state = play(explorer(), pawn, visit, { outcome: "wrong-answer" });
    state = play(state, "square-01");
    state = play(state, "vision-lab-defender-01", visit, { assistance: "demonstrated" });
    state = play(state, "place-01");
    expect(recallFor(state.profiles[0], visit).queue)
      .toContainEqual(expect.objectContaining({ activityId: pawn, reason: { kind: "retry", eventId: state.profiles[0].history[0].id } }));
  });

  it("does not fill a daily revisit with the wrong rule when the right board is already a warm-up", () => {
    const pawn = "vision-lab-defender-02";
    const helped = play(explorer(), pawn, visit, { assistance: "hinted" });
    const { steps } = dailyPuzzleSetFor(helped.profiles[0], {}, returning.today);
    expect(steps[0]).toMatchObject({ activityId: pawn, purpose: "warm-up" });
    expect(steps[1].purpose).toBe("starter");
  });

  it.each([{ assistance: "demonstrated" }, { outcome: "wrong-answer" }] as const)(
    "keeps delayed retrieval but does not award unseen transfer after prior Lab exposure %j", prior => {
      let state = play(explorer(), trio, visit, prior);
      state = play(state, pair, returning);
      state = play(state, trio, later);
      const { concepts } = recallFor(state.profiles[0], later);
      const target = state.profiles[0].history.at(-1)!.id;
      expect(concepts[0].evidence.delayed).toContain(target);
      expect(concepts[0].evidence.transfer).toBeUndefined();
    },
  );

  it("credits first independent play of a genuinely unseen linked Lab board", () => {
    const state = play(play(explorer(), pair), trio, returning);
    expect(recallFor(state.profiles[0], returning).concepts[0].evidence.transfer)
      .toEqual({ source: state.profiles[0].history[0].id, target: state.profiles[0].history[1].id });
  });

  it("reserves an unseen Lab pattern until its linked example has independent evidence", () => {
    const source = "vision-lab-pattern-03", target = "vision-lab-pattern-04";
    for (const profile of [
      play(explorer(), source, visit, { outcome: "wrong-answer" }).profiles[0],
      play(explorer(), source, visit, { assistance: "hinted" }).profiles[0],
    ]) {
      expect(recallFor(profile, returning).queue).toMatchObject([{ activityId: source }]);
    }
    expect(recallFor(play(explorer(), source).profiles[0], returning).queue)
      .toMatchObject([{ activityId: target }]);
  });

  it("pins an unseen Lab board for daily transfer only after independent evidence and validates the saved set", () => {
    const initial = explorer();
    expect(dailyPuzzleSetFor(initial.profiles[0], {}, returning.today).steps.every(step => step.purpose === "starter")).toBe(true);
    const assisted = play(initial, pair, visit, { assistance: "demonstrated" });
    expect(dailyPuzzleSetFor(assisted.profiles[0], {}, returning.today).steps[2].purpose).not.toBe("transfer");
    const independent = play(initial, pair);
    const id = independent.activeId!;
    let state = ensureDailyPuzzles(independent, id, returning.today);
    const set = state.profiles[0].puzzles![returning.today];
    expect(set.steps[2]).toMatchObject({ activityId: "vision-lab-rebuild-03", purpose: "transfer" });
    const provenance = { day: returning.today, position: 2 } as const;
    for (const position of [0, 1] as const) {
      state = play(state, set.steps[position].activityId, returning, { puzzle: { ...provenance, position } });
    }
    const transfer = set.steps[2].activityId;
    state = retainHelp(state, id, transfer, "hinted", provenance);
    state = importBackup(exportBackup(state), state.revision);
    expect(puzzleHelp(state.profiles[0], transfer, provenance)).toBe("hinted");
    expect(state.profiles[0].pendingHelp[transfer]).toBe("hinted");
    state = play(state, transfer, returning, { puzzle: provenance, outcome: "wrong-answer" });
    expect(state.profiles[0].puzzles?.[returning.today].cursor).toBe(2);
    state = play(state, transfer, returning, { puzzle: provenance });
    expect(state.profiles[0].puzzles?.[returning.today].cursor).toBe(3);
    expect(state.profiles[0].history.at(-1)).toMatchObject({ activityId: transfer, assistance: "hinted", puzzle: provenance });
    expect(dailyPuzzleSetFor(independent.profiles[0], {}, start).steps[0]).toMatchObject({ activityId: pair, purpose: "warm-up" });
  });
});
