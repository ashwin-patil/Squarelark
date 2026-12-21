import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { acceptedAwards, boardAnswer, describeMove, describeNotation, recognitionRetry } from "../../src/moveFeedback";
import { classifyTraceMistake } from "../../src/components/board/geometry";
import { exactTargets, missionById } from "../../src/engine";

describe("117: submitted board answers", () => {
  it("does not score legality, progress, race outcomes or an answer with no board square", () => {
    for (const outcome of ["illegal-move", "progress", "unsolved"] as const) {
      expect(boardAnswer(outcome, "e3")).toBeUndefined();
    }
    expect(boardAnswer("completed")).toBeUndefined();
    expect(boardAnswer("wrong-answer", "e3")).toEqual({ status: "wrong", squares: ["e3"] });
    expect(boardAnswer("completed", "e4")).toEqual({ status: "correct", squares: ["e4"] });
  });

  it("never labels a correct subset wrong or discloses a missing destination", () => {
    const mission = missionById("move-knight-03");
    const grade = (selection: string[]) => boardAnswer(exactTargets(mission, selection) ? "completed" : "wrong-answer", selection);
    expect(grade(["b5"])).toEqual({ status: "wrong", squares: [] });
    expect(grade(["f3", "b5"])).toEqual({ status: "correct", squares: ["f3", "b5"] });
  });

  it("marks an attempted divergence, not the next unplayed step", () => {
    const route = [["d4", "e4", "f4", "f5"]];
    const miss = classifyTraceMistake("knight", ["d4", "e4", "e5", "e6"], route, "d4");
    expect(boardAnswer("bad-trace", miss.badSquare)).toEqual({ status: "wrong", squares: ["e5"] });
  });
});

describe("accepted lesson awards", () => {
  const before = { completed: {}, badges: [{ id: "knight" }] };
  const after = { completed: { "knight-01": "hinted" as const }, badges: [{ id: "knight" }, { id: "rook" }] };

  it("reports only a newly earned first knight keepsake and new badge IDs", () => {
    expect(acceptedAwards(before, after, "knight-01")).toEqual({ knightKeepsake: true, badgeIds: ["rook"] });
    expect(acceptedAwards(after, after, "knight-01")).toEqual({ knightKeepsake: false, badgeIds: [] });
    expect(acceptedAwards(before, before, "knight-01")).toEqual({ knightKeepsake: false, badgeIds: [] });
    expect(acceptedAwards(before, after, "rook-01")).toEqual({ knightKeepsake: false, badgeIds: ["rook"] });
  });
});

describe("feedback copy", () => {
  it("points back to the piece clue without blaming the child", () => {
    expect(recognitionRetry("rook", "A pawn is short with a round head, in either color."))
      .toBe("That’s the rook. A pawn is short with a round head, in either color.");
  });

  it("describes the actual destination and distinguishes a capture from a quiet move", () => {
    expect(describeMove({ piece: "rook", to: "d4" })).toEqual({ art: "lantern", text: "Your rook reached d4." });
    expect(describeMove({ piece: "knight", to: "e6", captured: "pawn" }))
      .toEqual({ art: "basket", text: "Your knight hopped to e6 and caught the pawn." });
  });

  it("shows captures on the notation destination even when the captured pawn was on a different square", () => {
    expect(describeNotation({ san: "exd6", to: "d6", captured: "p" }))
      .toEqual({ art: "basket", text: "exd6: You captured and landed on d6." });
  });

  it("shows both pieces moving when the notation castles", () => {
    expect(describeNotation({ san: "O-O-O", to: "c1" }))
      .toEqual({ art: "lantern", text: "O-O-O: Your king reached c1 and the rook moved beside it." });
  });

  it.each([
    { fen: "7k/P7/8/8/8/8/8/7K w - - 0 40", san: "a8=Q+", art: "lantern", cue: /a8.*became a queen/i },
    { fen: "1r5k/P7/8/8/8/8/8/7K w - - 0 40", san: "axb8=N", art: "basket", cue: /captured.*b8.*became a knight/i },
  ])("names the new piece after $san", ({ fen, san, art, cue }) => {
    expect(describeNotation(new Chess(fen).move(san))).toEqual({ art, text: expect.stringMatching(cue) });
  });
});
