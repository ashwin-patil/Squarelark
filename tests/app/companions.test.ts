import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ChessCompanion, companionCue } from "../../src/components/ChessCompanion";
import { correctMovementTrace, movementActivities, movementDemonstration, movementPaths } from "../../src/engine";

const cast = [
  { piece: "rook", name: "Rolly", rule: /straight.*cannot turn or jump/, legal: ["d4", "d5", "d6", "d7"], illegal: ["d4", "d5", "e5"] },
  { piece: "bishop", name: "Benny", rule: /diagonal.*cannot jump/, legal: ["d4", "e5", "f6", "g7"], illegal: ["d4", "e5", "f5"] },
  { piece: "knight", name: "Nibbles", rule: /one L-shaped jump.*two squares one way and one sideways/, legal: ["d4", "e4", "f4", "f5"], illegal: ["d4", "d5", "e5"] },
  { piece: "pawn", name: "Pip", rule: /empty square straight ahead.*captures one square diagonally forward/, legal: ["d2", "d3", "d4"], illegal: ["d2", "e3"] },
  { piece: "queen", name: "Queenie", rule: /straight or diagonally.*cannot turn or jump/, legal: ["d4", "e5", "f6", "g7", "h8"], illegal: ["d4", "d5", "e5"] },
  { piece: "king", name: "King Wobble", rule: /one square.*never into check/, legal: ["d4", "e5"], illegal: ["d4", "d5", "d6"] },
] as const;

it.each(cast)("$name has three distinct reactions with the same truthful rule cue", ({ piece, name, rule }) => {
  const views = (["normal", "encouragement", "celebration"] as const).map(reaction => {
    const markup = renderToStaticMarkup(createElement(ChessCompanion, { piece, reaction }));
    expect(markup).toContain(name);
    expect(markup).toContain(`data-reaction="${reaction}"`);
    expect(markup).toMatch(rule);
    expect(markup).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(markup).not.toMatch(/<button|tabindex|<audio|<image/);
    return markup.match(/<svg.*<\/svg>/)?.[0];
  });
  expect(new Set(views).size).toBe(3);
});

it("keeps the knight's default visible and spoken cue independent of trace ribbons", () => {
  const markup = renderToStaticMarkup(createElement(ChessCompanion, { piece: "knight" }));
  expect(markup).not.toMatch(/ribbon|trace/i);
  expect(companionCue("knight")).not.toMatch(/ribbon|trace/i);
});

it("SQ-30 AC-03: limits the king's movement drill cue to steps without changing the chess rule", () => {
  const cue = companionCue("king", true);
  expect(cue).toMatch(/one.square.*in any direction/i);
  expect(cue).toMatch(/does not test check/i);
  expect(renderToStaticMarkup(createElement(ChessCompanion, { piece: "king", movementOnly: true }))).toContain(cue);
  expect(companionCue("king")).toContain("never into check");
});

it.each(cast)("$name uses the existing guided board without teaching an illegal route", ({ piece, legal, illegal }) => {
  const guide = movementActivities(piece).find(m => m.guided);
  if (!guide) throw new Error(`Missing guide for ${piece}`);
  expect(correctMovementTrace(guide, [...legal])).toBe(true);
  expect(movementPaths(guide, guide.choices[0])[0]).toEqual(legal);
  const fixture = { ...guide, from: illegal[0], choices: [illegal[illegal.length - 1]] };
  expect(correctMovementTrace(fixture, [...illegal])).toBe(false);
  expect(movementDemonstration(fixture)).not.toContainEqual(illegal);
  for (const path of movementDemonstration(guide)) {
    expect(path[0]).toBe(guide.from);
    expect(movementPaths(guide, path[path.length - 1])).toContainEqual(path);
  }
});
