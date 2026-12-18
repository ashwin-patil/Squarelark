import { describe, expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { dailyPuzzleCatalog } from "../../src/dailyPuzzles";
import { dailyCatalog, playableWorld } from "../../src/engine";
import { classicStops, journeyStops } from "../../src/journey";
import { planPractice } from "../../src/practice";
import { recallFor } from "../../src/recall";
import { explorer, play, returning, visit } from "../fixtures/recall";
import {
  academyGame, academyMoves, evaluateOpeningMove, openingAcademy, validateOpeningAcademy,
} from "../../src/openingAcademy";

function activity(id: string) {
  const card = openingAcademy.find(entry => entry.id === `opening-${id}`);
  if (!card || card.kind === "setup") throw new Error(`Missing move activity: ${id}`);
  return card;
}

describe("Opening Academy", () => {
  it("replays the entire authored inventory and every reply and accepted branch", () => {
    expect(openingAcademy).toHaveLength(18);
    expect(validateOpeningAcademy(openingAcademy)).toBeGreaterThan(18);
  });

  it("distinguishes a named example from a legal, sensible alternative", () => {
    const italian = activity("italian");
    const game = academyGame([]);
    expect(evaluateOpeningMove(italian, 0, game, "d2d4").outcome).toBe("try-again");
    expect(evaluateOpeningMove(activity("white-center"), 0, game, "d2d4").outcome).toBe("accepted");
    expect(evaluateOpeningMove(activity("white-center"), 0, game, "e2e4").outcome).toBe("accepted");
    expect(game.history()).toEqual([]);
  });

  it("rejects illegal authored moves, wrong-side replies, and an unsafe Scholar's Mate choice", () => {
    const castle = activity("white-castle");
    expect(() => validateOpeningAcademy([{ ...castle, history: [] }])).toThrow(/illegal/i);
    const italian = activity("italian");
    expect(() => validateOpeningAcademy([{ ...italian, turns: [
      { ...italian.turns[0], reply: "g1f3" }, ...italian.turns.slice(1),
    ] }])).toThrow(/illegal/i);
    const scholar = activity("scholar");
    const game = academyGame(scholar.history);
    expect(evaluateOpeningMove(scholar, 0, game, "e1e8").outcome).toBe("illegal");
    expect(evaluateOpeningMove(scholar, 0, game, "a7a6").outcome).toBe("danger");
    expect(evaluateOpeningMove(scholar, 0, game, "g7g6").outcome).toBe("accepted");
    expect(evaluateOpeningMove(scholar, 0, game, "d8e7").outcome).toBe("accepted");
    const afterQueenDefense = academyGame([...scholar.history, "d8f6", "h5f7", "f6f7"]);
    expect(afterQueenDefense.history().slice(-3)).toEqual(["Qf6", "Qxf7+", "Qxf7"]);
    for (const move of ["d8f6", "g8h6", "d7d5"]) {
      expect(evaluateOpeningMove(scholar, 0, game, move).outcome, move).toBe("accepted");
    }
    expect(evaluateOpeningMove(scholar, 0, game, "d8g5").outcome).toBe("try-again");
    expect(() => validateOpeningAcademy([{ ...scholar, turns: [
      { ...scholar.turns[0], choices: [{ move: "a7a6", purpose: "Ignore the threat." }] },
    ] }])).toThrow(/mate/i);
  });

  it("preserves turn, standard castling entitlement and en passant across replay", () => {
    const game = academyGame(["e2e4", "a7a6", "e4e5", "d7d5"]);
    expect(academyMoves(game).some(move => move.from === "e5" && move.to === "d6" && move.isEnPassant())).toBe(true);
    const rookReturns = academyGame(["h2h3", "a7a6", "h1h2", "a6a5", "h2h1", "b7b6"]);
    expect(rookReturns.turn()).toBe("w");
    expect(rookReturns.getCastlingRights("w")).toEqual({ k: false, q: true });
    expect(rookReturns.history()).toHaveLength(6);
  });

  it("replays the three named examples to their exact final SAN history", () => {
    for (const [id, san] of [
      ["italian", ["e4", "e5", "Nf3", "Nc6", "Bc4"]],
      ["queens-pawn", ["d4", "d5", "Nf3", "Nf6"]],
      ["scotch", ["e4", "e5", "Nf3", "Nc6", "d4"]],
    ] as const) {
      const card = activity(id);
      expect(academyGame(card.turns.flatMap(turn => [turn.choices[0].move, ...(turn.reply ? [turn.reply] : [])])).history()).toEqual(san);
    }
  });

  it("publishes 18 stable world activities, not new Journey stops or Daily puzzles", () => {
    const ids = [
      "light-corner", "queen-home", "first", "white-center", "black-center", "knight", "bishop", "open-line",
      "white-castle", "black-castle", "rooks", "fresh-piece", "queen-wait", "italian", "queens-pawn", "scotch",
      "different-reply", "scholar",
    ].map(id => `opening-${id}`);
    expect(playableWorld("opening").activities.map(card => card.id)).toEqual(ids);
    for (const id of ids) {
      expect(curriculum.lookup({ activityId: id, contentVersion: 1 })).toMatchObject({ worldId: "opening", mode: "world" });
    }
    expect([...dailyCatalog, ...dailyPuzzleCatalog, ...journeyStops, ...classicStops].map(stop => stop.id))
      .not.toContainEqual(expect.stringMatching(/^opening-/));
    const { activityIds } = planPractice(explorer().profiles[0], visit, "quick", { kind: "world", id: "opening" });
    expect(activityIds).toHaveLength(5);
    expect(activityIds.every(id => ids.includes(id))).toBe(true);
  });

  it("does not grant independent credit for copies or offer them as due recall", () => {
    const copied = play(explorer(), "opening-italian");
    const learner = copied.profiles[0];
    expect(learner.history.at(-1)).toMatchObject({ activityId: "opening-italian", assistance: "demonstrated" });
    expect(learner.stars.awards.filter(award => award.subject === "opening-italian@1").map(award => award.reason)).toEqual(["completion"]);
    const [afterCopy] = recallFor(learner, returning).queue;
    expect(afterCopy?.conceptId).toBe("opening.principles");
    expect(curriculum.lookup(afterCopy).variant.kind).toBe("example");
    const practiced = play(copied, "opening-white-center", visit, { assistance: "hinted" }).profiles[0];
    const [offer] = recallFor(practiced, returning).queue;
    expect(offer?.conceptId).toBe("opening.principles");
    expect(offer?.activityId).not.toBe("opening-white-center");
    expect(planPractice(practiced, returning, "quick").activityIds[0]).toBe(offer?.activityId);
  });

  it("revisits a mate-defense miss and cannot award recovery for adapting to a quiet reply", () => {
    const missed = play(explorer(), "opening-scholar", visit, { outcome: "wrong-answer" });
    const [learner] = missed.profiles;
    const missId = learner.history[0].id;
    const evidence = { starEvidence: { recallOf: missId } };
    expect(recallFor(learner, returning).queue[0]?.activityId).toBe("opening-scholar");
    expect(planPractice(learner, returning, "quick").activityIds[0]).toBe("opening-scholar");
    expect(() => play(missed, "opening-different-reply", returning, evidence)).toThrow(/recall/i);
    const recovered = play(missed, "opening-scholar", returning, evidence).profiles[0];
    expect(recovered.stars.awards).toContainEqual({ reason: "recall", subject: "opening.mate-defense", eventId: recovered.history.at(-1)?.id });
  });
});
