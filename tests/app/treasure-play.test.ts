import { Chess } from "chess.js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TreasureTradersPlayer from "../../src/components/TreasureTradersPlayer";
import { treasureAttempt, treasureCaptureAction, treasureCaptureChoices, treasurePreview, treasureReviewHelp } from "../../src/treasurePlay";
import { treasureCatalog } from "../../src/treasureTraders";

function example(id: string) {
  const card = treasureCatalog.find(card => card.id === id);
  if (!card) throw new Error(`Missing Treasure Traders fixture: ${id}`);
  return card;
}

function board(id: string) {
  const card = example(id);
  if (!("fen" in card)) throw new Error(`Expected a board fixture: ${id}`);
  return card;
}

function render(card: ReturnType<typeof example>) {
  return renderToStaticMarkup(createElement(TreasureTradersPlayer, {
    example: card, onHelp: async () => true, onRecord: async () => ({ awards: null }),
    onPrizeViewed: async () => true,
    onNext: () => undefined, onBack: () => undefined,
  }));
}

describe("Treasure Traders player AC-02", () => {
  it("renders static pictures separately and does not reveal replies or a verdict before a capture", () => {
    const pictured = render(example("treasure-match-rook"));
    expect(pictured).toContain('aria-label="5 tokens"');
    expect(pictured).not.toContain("facing board:");
    expect(pictured).not.toContain("Try this one");
    const capture = render(board("treasure-free-choices"));
    expect(capture).toContain("White-facing board:");
    expect(capture.match(/Predict capture:/g)).toHaveLength(3);
    expect(capture).not.toContain("Show reply:");
    expect(capture).not.toContain("See what happens");
    expect(render(board("treasure-deal-black"))).not.toContain("Judge the exchange");
  });

  it("shows a restored demonstration on the correct capture option", () => {
    const markup = renderToStaticMarkup(createElement(TreasureTradersPlayer, {
      example: board("treasure-poison-queen"), initialHelp: "demonstrated",
      onHelp: async () => true, onRecord: async () => ({ awards: null }),
      onPrizeViewed: async () => true,
      onNext: () => undefined, onBack: () => undefined,
    }));
    expect(markup).toContain("Predict capture: White queen on d2 takes the rook on d5.<small>Try this one</small>");
    expect(markup).not.toContain("Predict capture: White queen on d2 takes the pawn on a2.<small>Try this one</small>");
  });

  it("labels both axes on the starting board in the learner's orientation", () => {
    const axes = (markup: string, label: string) => Array.from(
      markup.matchAll(new RegExp(`<span class="${label}" aria-hidden="true">([a-h1-8])</span>`, "g")),
      match => match[1],
    ).join("");
    const white = render(board("treasure-free-choices"));
    const black = render(board("treasure-free-black"));
    expect([axes(white, "file"), axes(white, "rank")]).toEqual(["abcdefgh", "87654321"]);
    expect([axes(black, "file"), axes(black, "rank")]).toEqual(["hgfedcba", "12345678"]);
  });

  it("shows each actual legal reply and compares the pieces that came off", () => {
    const [exchange] = treasureCaptureChoices(board("treasure-poison-queen"));
    const preview = treasurePreview(exchange);
    expect(preview.capture).toMatchObject({ text: "White queen on d2 takes the rook on d5.", squares: ["d2", "d5"] });
    expect(new Chess(preview.capture.fen).get("d5")).toEqual({ color: "w", type: "q" });
    expect(preview.replies.map(reply => reply.id).toSorted()).toEqual(["c6d5", "e6d5"]);
    for (const reply of preview.replies) {
      const position = new Chess(reply.fen);
      expect(position.get("d5")).toEqual({ color: "b", type: "p" });
      expect(position.get(reply.squares[0])).toBeUndefined();
      expect(reply.text).toContain("takes the queen on d5");
    }
    expect(preview.material).toBe("White took a rook. Black took a queen back.");
  });

  it("shows a real board change without inventing a blocked or pinned reply", () => {
    for (const id of ["treasure-free-blocked", "treasure-free-pinned"]) {
      const [exchange] = treasureCaptureChoices(board(id));
      const preview = treasurePreview(exchange);
      expect(preview.capture.fen).not.toBe(exchange.capture.before);
      expect(preview.replies).toEqual([]);
      expect(preview.material).toBe("No legal move takes that piece back on this square.");
    }
  });

  it("allows retry after a plausible capture and accepts either correct alternative", () => {
    const card = board("treasure-free-choices");
    const choices = treasureCaptureChoices(card);
    expect(choices.map(({ capture }) => capture.from + capture.to)).toEqual(["a2a5", "f3e5", "f3h4"]);
    expect(treasureAttempt(card, "f3h4", "independent")).toEqual({ outcome: "wrong-answer", assistance: "independent" });
    for (const choice of ["a2a5", "f3e5"]) {
      expect(treasureAttempt(card, choice, "independent")).toEqual({ outcome: "completed", assistance: "independent" });
      expect(treasureAttempt(card, choice, "hinted")).toEqual({ outcome: "completed", assistance: "hinted" });
    }
  });

  it("locks predictions before disclosure but does not award completion until after feedback", () => {
    const card = board("treasure-free-choices");
    const wrong = treasureCaptureAction(card, "f3h4", "independent");
    const correct = treasureCaptureAction(card, "a2a5", "independent");
    expect(wrong).toEqual({ kind: "predict", choice: "f3h4", saveAt: "reveal", attempt: { outcome: "wrong-answer", assistance: "independent" } });
    expect(correct).toEqual({ kind: "predict", choice: "a2a5", saveAt: "finish", attempt: { outcome: "completed", assistance: "independent" } });
    expect(treasureReviewHelp(treasureAttempt(card, "f3h4", "independent"))).toBe("hinted");
    expect(treasureReviewHelp(treasureAttempt(card, "f3h4", "demonstrated"))).toBeUndefined();
    expect(treasureReviewHelp(treasureAttempt(card, "a2a5", "independent"))).toBeUndefined();
    expect(treasureCaptureAction(board("treasure-deal-pawn"), "c4d5", "independent")).toEqual({ kind: "inspect", choice: "c4d5" });
  });

  it("records authored guidance and retained demonstration; good deals grade the verdict, not the shown move", () => {
    expect(treasureAttempt(example("treasure-match-pawn"), "1", "independent")).toEqual({ outcome: "completed", assistance: "demonstrated" });
    const card = board("treasure-deal-pawn");
    expect(treasureAttempt(card, "c4d5", "independent").outcome).toBe("wrong-answer");
    expect(treasureAttempt(card, "even", "demonstrated")).toEqual({ outcome: "wrong-answer", assistance: "demonstrated" });
    expect(treasureAttempt(card, "gain", "demonstrated")).toEqual({ outcome: "completed", assistance: "demonstrated" });
  });
});
