import { Chess } from "chess.js";
import { describe, expect, it, vi } from "vitest";
import { fluencyDemoText, fluencyFeedback } from "../../src/components/MissionPlayer";
import { narrateMoveResult } from "../../src/components/MoveFeedback";
import { openingHelp } from "../../src/components/OpeningAcademyPlayer";
import { visionLabCues } from "../../src/components/VisionLabPlayer";
import { curriculum } from "../../src/curriculumMap";
import { defenseAnswers, defenseResult } from "../../src/defense";
import { endgameTurn } from "../../src/endgame";
import * as engine from "../../src/engine";
import {
  actions, attacks, exactTargets, fluencyCatalog, fluencyDrill, initialPosition, isFluency, isGuided, legalMoves,
  missionById, missionSkills, opponent, play, registeredMissions, solution, step, targetDemoText, targetSquares,
  validateCatalog, type Mission,
} from "../../src/engine";
import { mastersTurn } from "../../src/masters";
import { leagueStages, leagueTurn } from "../../src/miniChessLeague";
import { isMatch, mixedAnswers, mixedResult } from "../../src/mixedTactics";
import { describeMove, describeNotation, describeTargets } from "../../src/moveFeedback";
import { fluencyAnswers, matchesFluencyAnswer } from "../../src/movementFluency";
import { notationExplanation, notationGame, notationMove, notationPrompt } from "../../src/notation";
import { academyGame, evaluateOpeningMove, openingCardFor, playAcademyMove } from "../../src/openingAcademy";
import { generateLeagueStart } from "../../src/practiceLeague";
import { practiceQuestionKey } from "../../src/practiceQuestionKey";
import { generatePracticeQuestion, resolvePracticeQuestion } from "../../src/practiceVariants";
import { strategyLines, strategyResult, validateStrategyBoard } from "../../src/strategy";
import { treasureAttempt, treasureCaptureChoices, treasurePreview } from "../../src/treasurePlay";
import { treasureAnswers } from "../../src/treasureTraders";
import { visionAnswers, type VisionCard } from "../../src/visionLab";
import { beginVisionLab, evaluateVisionLab, visionLabTransition, visionLabView } from "../../src/visionLabPlay";
import { fixedPracticeTask } from "../fixtures/practiceBaseline";

const ref = (activityId: string, seed = 0) => ({ activityId, contentVersion: 1, generatorVersion: 1, seed } as const);
const families = registeredMissions.filter(m => !fixedPracticeTask(m) &&
  !(m.kind === "movement" && !isFluency(m)) && !["place-01", "place-02", "square-05"].includes(m.id));

function lab(card: VisionCard) {
  const answers = visionAnswers(card);
  let state = beginVisionLab(card);
  if (state.phase === "ready") {
    state = visionLabTransition(card, state, { type: "look" });
    expect(visionLabView(card, state).board).toEqual(card.board);
    state = visionLabTransition(card, state, { type: "hide" });
    expect(visionLabView(card, state).board).toEqual(card.kind === "change" ? card.after : []);
  }
  expect(visionLabView(card, state)).toMatchObject({ shownPatterns: [], shownSquares: [], selected: [] });
  const prompt = visionLabCues(card, state, visionLabView(card, state));
  expect(prompt).toMatchObject({ hint: "", shown: "" });
  if ("target" in card) expect(prompt.narration).toContain(card.target);
  if ("actor" in card) expect(prompt.narration).toContain(card.actor);
  const hinted = visionLabTransition(card, state, { type: "acknowledged-help", mode: "hinted" });
  expect(visionLabCues(card, hinted, visionLabView(card, hinted)).narration).toContain(card.hint);
  const demo = visionLabTransition(card, state, { type: "acknowledged-help", mode: "demonstrated" });
  const shown = visionLabView(card, demo);
  const { narration } = visionLabCues(card, demo, shown);
  for (const answer of answers) {
    let attempt = state;
    if (answer.kind === "placement") {
      expect(shown.board).toEqual(answer.pieces);
      for (const piece of answer.pieces) expect(narration).toContain(`${piece.color} ${piece.type} on ${piece.square}`);
      for (const piece of answer.pieces) attempt = visionLabTransition(card, attempt, { type: "square", square: piece.square, piece });
    } else if (answer.kind === "pattern") {
      expect(shown.shownPatterns).toEqual([answer.value]);
      expect(narration).toContain(`Pattern ${answer.value.toUpperCase()}`);
      attempt = visionLabTransition(card, state, { type: "pattern", id: answer.value });
    } else {
      expect(shown.shownSquares).toContain(answer.value);
      expect(narration).toContain(answer.value);
      attempt = visionLabTransition(card, state, { type: "square", square: answer.value });
    }
    expect(evaluateVisionLab(card, attempt)).toEqual({ outcome: "completed", assistance: "independent" });
  }
  if ("choices" in card && card.kind !== "pattern") {
    for (const square of card.choices) {
      const selected = visionLabTransition(card, state, { type: "square", square });
      expect(evaluateVisionLab(card, selected)?.outcome).toBe(shown.shownSquares.includes(square) ? "completed" : "wrong-answer");
    }
  } else expect(answers).toHaveLength(1);
}

function checkBoard(m: Extract<Mission, { pieces: engine.Piece[] }>) {
  let position = initialPosition(m);
  const line = solution(m);
  if (!line?.length) throw new Error(`No demonstration: ${m.id}`);
  if ("targets" in m) {
    expect(m.hint).toContain(m.from);
    expect(m.hint).toContain(m.targets[0]);
    expect(m.instruction).not.toMatch(/\b[a-h][1-8]\b/);
    expect(line.length).toBeLessThanOrEqual(m.maxMoves);
  }
  if (m.kind === "fork" || m.kind === "interaction" || m.kind === "tactic") {
    const winners = (board: Mission) => actions(board, initialPosition(board)).filter(a =>
      step(board, initialPosition(board), a).result === "won");
    const accepted = winners(m);
    expect(accepted).toHaveLength(winners(missionById(m.id)).length);
    if (m.kind !== "fork") {
      const first = accepted[0];
      if (!("to" in first)) throw new Error(m.id);
      expect(m.hint).toContain(first.to);
      for (const square of m.instruction.match(/\b[a-h][1-8]\b/g) ?? []) {
        expect(position.pieces.some(p => p.square === square)).toBe(true);
      }
    }
    if (m.kind === "fork") for (const move of actions(m, position)) {
      const after = step(m, position, move);
      const knight = after.pieces.find(p => p.square === after.actor)!;
      const attacked = after.pieces.filter(p => p.color === "black" && attacks(knight, p.square, after.pieces));
      expect(after.result === "won").toBe(attacked.length >= 2);
    }
  }
  if ("targets" in m && m.maxMoves === 1) {
    const actor = position.pieces.find(p => p.square === m.from)!;
    const moves = legalMoves(actor, position.pieces);
    expect(position.pieces.filter(p => moves.includes(p.square)).map(p => p.square)).toEqual(m.targets);
  }
  for (const move of line) {
    expect(position.turn).toBe("white");
    if ("to" in move) {
      const piece = position.pieces.find(p => p.square === move.from)!;
      const captured = position.pieces.find(p => p.square === move.to);
      const result = describeMove({ piece: piece.type, to: move.to, captured: captured?.type });
      expect(narrateMoveResult(result, null)).toContain(move.to);
      if (captured) expect(result.text).toContain(captured.type);
    }
    const next = step(m, position, move);
    position = play(m, position, move);
    if (m.kind === "pawn" && next.result === "playing") {
      expect(next.turn).toBe("black");
      expect(position).toEqual(step(m, next, opponent(m, next)));
    }
  }
  expect(position.result).toBe("won");
}

function checkQuestion(m: Mission) {
  if (m.kind === "strategy") validateStrategyBoard(m);
  else validateCatalog([m]);
  if (m.kind === "danger" || m.kind === "coordinate") {
    const answers = targetSquares(m);
    expect(answers).toHaveLength(targetSquares(missionById(m.id)).length);
    if (m.kind === "danger") {
      for (const piece of m.pieces.filter(p => p.color === "white")) {
        expect(answers.includes(piece.square)).toBe(m.pieces.some(p => p.color === "black" && attacks(p, piece.square, m.pieces)));
      }
      for (const square of m.hint.match(/\b[a-h][1-8]\b/g) ?? []) {
        expect(m.pieces.some(p => p.color === "black" && p.square === square)).toBe(true);
      }
    }
    expect(exactTargets(m, answers.toReversed())).toBe(true);
    expect(exactTargets(m, answers.slice(1))).toBe(false);
    expect(targetDemoText(answers, true)).toContain(answers.join(", "));
    expect(narrateMoveResult(describeTargets(m, answers), null)).toContain(answers.join(", "));
    if (m.kind === "coordinate" && m.objective === "square") {
      expect(answers).toEqual([m.value]);
      expect(m.instruction).toContain(m.value);
      expect(m.title).toContain(m.value);
      expect(m.hint).toContain(`file ${m.value[0]} until you reach rank ${m.value[1]}`);
    }
    return;
  }
  if ("pieces" in m) return checkBoard(m);
  if (isFluency(m)) {
    const drill = fluencyDrill(m);
    const answers = fluencyAnswers(drill);
    expect(initialPosition(m).turn).toBe(m.side);
    expect(m.instruction).toContain(m.from);
    if ("to" in m.task) expect(m.instruction).toContain(m.task.to);
    if (m.task.kind === "legal") expect(answers).toEqual([[m.task.answer]]);
    if (m.task.kind === "blocker") expect(answers).toHaveLength(1);
    const demo = fluencyDemoText(drill, answers[0]);
    for (const value of answers[0]) expect(demo.toLowerCase()).toContain(value);
    if (m.task.kind === "identify") expect(m.instruction).not.toContain(m.piece);
    for (const answer of answers) {
      expect(matchesFluencyAnswer(drill, answer)).toBe(true);
      expect(matchesFluencyAnswer(drill, answer.slice(1))).toBe(false);
      const feedback = narrateMoveResult(fluencyFeedback(drill, answer), null);
      if (m.task.kind === "legal") expect(feedback).toContain(m.hint);
      else if (m.task.kind === "route" || m.task.kind === "open") expect(feedback).toContain(m.task.to);
      else for (const value of answer) expect(feedback).toContain(value);
    }
    return;
  }
  switch (m.kind) {
    case "vision-lab": {
      const base = missionById(m.id);
      if (base.kind !== m.kind) throw new Error(m.id);
      expect(m.card).toMatchObject({ id: m.id, instruction: m.instruction, hint: m.hint, stage: base.card.stage, kind: base.card.kind });
      expect(visionAnswers(m.card)).toHaveLength(visionAnswers(base.card).length);
      return lab(m.card);
    }
    case "notation": {
      const game = notationGame(m), move = notationMove(m);
      expect(game.moves().filter(san => san === notationPrompt(m))).toHaveLength(1);
      expect(notationExplanation(m).join(" ")).toContain(move.to);
      expect(narrateMoveResult(describeNotation(move), null)).toContain(move.to);
      expect(move.color).toBe(game.turn());
      if (m.topic === "en-passant") {
        expect(move.isEnPassant()).toBe(true);
        expect(game.history({ verbose: true }).at(-1)?.isBigPawn()).toBe(true);
      }
      if (m.topic === "promotion") expect(move.promotion).toBeTruthy();
      game.move(move);
      expect(game.inCheck()).toBe(m.san.endsWith("+"));
      return;
    }
    case "opening": {
      expect(m.history).toBeDefined();
      const card = openingCardFor(m.id, m.history);
      if (card.kind !== "plan") throw new Error(m.id);
      const game = academyGame(card.history);
      if (card.introReply) {
        expect(openingHelp(card, 0, "intro", "demonstrated", false).answerMove).toBeUndefined();
        expect(game.turn()).not.toBe(card.side);
        expect(playAcademyMove(game, card.introReply).piece).toBe("p");
      }
      expect(game.turn()).toBe(card.side);
      expect(game.history({ verbose: true }).map(move => move.lan)).toEqual(m.history);
      expect(game.inCheck()).toBe(false);
      if (m.id.endsWith("-castle")) expect(game.getCastlingRights(card.side).k).toBe(true);
      expect(card.prompt).toBe(m.instruction);
      expect(card.hint).toBe(m.hint);
      expect(openingHelp(card, 0, "turn", "independent", true)).toEqual({
        instruction: m.instruction, hint: "", arrow: undefined, answerMove: undefined,
      });
      expect(openingHelp(card, 0, "turn", "hinted", true)).toMatchObject({ hint: m.hint, answerMove: undefined });
      const first = card.turns[0].choices[0].move;
      expect(openingHelp(card, 0, "turn", "demonstrated", true)).toMatchObject({
        answerMove: first, arrow: `Follow the arrow from ${first.slice(0, 2)} to ${first.slice(2)}.`,
      });
      if (card.threat) expect(game.attackers(card.threat, "w").sort()).toEqual(["c4", "h5"]);
      const before = game.fen();
      for (const choice of card.turns[0].choices) {
        expect(evaluateOpeningMove(card, 0, game, choice.move)).toEqual({ outcome: "accepted", answer: choice });
        expect(game.fen()).toBe(before);
      }
      return;
    }
    case "treasure": {
      const answers = treasureAnswers(m.example);
      for (const answer of answers) expect(treasureAttempt(m.example, answer, "independent")).toEqual({
        outcome: "completed", assistance: "independent",
      });
      if ("fen" in m.example) for (const exchange of treasureCaptureChoices(m.example)) {
        const preview = treasurePreview(exchange);
        expect(preview.capture.text).toContain(exchange.capture.to);
        expect(preview.replies.map(r => r.id)).toEqual(exchange.replies.map(r => r.lan));
      }
      return;
    }
    case "defense": case "mixed": {
      const answers = m.kind === "defense" ? defenseAnswers(m) : mixedAnswers(m);
      if (m.kind === "mixed" && isMatch(m)) expect(answers).toHaveLength(1);
      for (const code of answers) {
        const result = m.kind === "defense" ? defenseResult(m, code) : mixedResult(m, code);
        expect(result.outcome).toBe("completed");
        if (code === "none") expect(answers).toEqual(["none"]);
        else if (code.length >= 4) expect(new Chess(m.fen).moves({ verbose: true }).some(move => move.lan === code)).toBe(true);
      }
      return;
    }
    case "strategy": {
      const lines = strategyLines(m);
      expect(lines[0].observed).not.toBe(lines[1].observed);
      for (const i of [0, 1] as const) {
        const result = strategyResult(m, i);
        expect(result.outcome === "completed").toBe(lines[i].observed > lines[1 - i].observed);
        expect(result.reply.lan).toBe(m.plans[i].reply);
        expect(result.text).toBe(m.plans[i].explanation);
      }
      return;
    }
    case "endgame": case "masters": {
      const turn = (first?: string) => m.kind === "endgame" ? endgameTurn(m, first) : mastersTurn(m, first);
      const start = turn();
      for (const answer of start.answers) {
        const result = start.play(answer.lan);
        expect(narrateMoveResult(result, null)).not.toBe("");
        if (result.outcome !== "progress") expect(result.outcome).toBe("completed");
        else {
          const next = turn(answer.lan);
          expect(result.reply.color).not.toBe(answer.color);
          expect(next.game.fen()).toBe(result.reply.after);
          expect(next.answers.length).toBeGreaterThan(0);
          for (const finish of next.answers) expect(next.play(finish.lan).outcome).toBe("completed");
        }
      }
      return;
    }
    default: throw new Error(`Uncovered Practice family: ${m.id}`);
  }
}

describe("#137 AC-01/02/03: expanded v1 Practice pools", () => {
  it("rejects unrelated histories, even when the moves are legal for the same side", () => {
    expect(() => openingCardFor("opening-knight", ["d2d4", "d7d5"])).toThrow("Unsupported opening history");
    expect(() => openingCardFor("opening-different-reply", ["e2e4"])).toThrow("Unsupported opening history");
    for (const id of ["opening-italian", "opening-first", "opening-white-center", "opening-open-line", "opening-black-center"]) {
      expect(() => openingCardFor(id, [])).toThrow("Unsupported opening history");
    }
  });

  it("keeps rejected boards out of fresh play and never substitutes one on replay", () => {
    const id = "fork-03", base = missionById(id);
    const validate = engine.validateCatalog;
    const check = vi.spyOn(engine, "validateCatalog");
    try {
      check.mockImplementation(input => {
        if (Array.isArray(input) && input[0] === base) return validate(input);
        throw new Error(`Unsolvable activity: ${id}`);
      });
      expect(generatePracticeQuestion(ref(id))).toMatchObject({ kind: "authored", reason: "no-safe-variant", mission: base });
      expect(() => resolvePracticeQuestion(ref(id))).toThrow("Unavailable saved Practice question");
    } finally {
      check.mockRestore();
    }
  });

  it.each(families.map(m => m.id))("resolves 100 seeds and checks every distinct task for %s", { timeout: 30_000 }, id => {
    const base = structuredClone(missionById(id));
    const exercise = curriculum.lookup(ref(id));
    const tasks = new Map<string, Mission>();
    for (let seed = 0; seed < 100; seed++) {
      const request = ref(id, seed);
      const question = generatePracticeQuestion(request);
      if (question.kind !== "generated") throw new Error(`${id}/${seed}: ${question.reason}`);
      expect(question.ref).toEqual(request);
      const known = tasks.get(question.key);
      if (known) {
        expect(question.mission).toEqual(known);
        continue;
      }
      const { mission, key } = question;
      expect(resolvePracticeQuestion(request)).toEqual(question);
      expect(practiceQuestionKey(mission)).toBe(key);
      expect(key).not.toBe(practiceQuestionKey(base));
      expect(mission.id).toBe(base.id);
      expect(missionSkills(mission)).toEqual(missionSkills(base));
      expect(isGuided(mission)).toBe(false);
      expect(curriculum.lookup(question.ref)).toEqual(exercise);
      checkQuestion(mission);
      tasks.set(key, mission);
    }
    const excluded = new Set(tasks.keys());
    expect(new Set(Array.from({ length: 7 }, (_, seed) => resolvePracticeQuestion(ref(id, seed)).key)).size)
      .toBe(Math.min(7, tasks.size));
    expect(generatePracticeQuestion(ref(id, 0xffffffff), excluded)).toMatchObject({
      kind: "authored", reason: "pool-exhausted", mission: base,
    });
    const first = resolvePracticeQuestion(ref(id));
    excluded.delete(first.key);
    expect(generatePracticeQuestion(ref(id, tasks.size - 1), excluded)).toEqual(first);
    expect(missionById(id)).toEqual(base);
  });

  it("reserves separate fluency starts for independent sources and their transfers", () => {
    const starts = (id: string) => {
      const boards = [missionById(id), ...Array.from({ length: 16 }, (_, seed) => resolvePracticeQuestion(ref(id, seed)).mission)];
      return new Set(boards.map(m => isFluency(m) && m.from));
    };
    for (const m of fluencyCatalog.filter(m => m.stage === "transfer")) {
      const { variant } = curriculum.lookup(ref(m.id));
      if (variant.kind !== "transfer") throw new Error(m.id);
      const source = starts(variant.from.activityId);
      expect([...starts(m.id)].filter(square => source.has(square))).toEqual([]);
    }
  });

  it.each(["pawn-02", "rook-01", "bishop-05", "knight-01", "knight-08", "danger-04", "fork-03",
    "fluency-rook-first-stop", "fluency-knight-two-jumps", "fluency-rook-footprints", "vision-a4",
    "vision-lab-rebuild-04", "vision-lab-change-04", "vision-lab-pattern-03", "vision-lab-ghost-03",
    "vision-lab-defender-02", "vision-lab-safe-04", "notation-pawns-02", "notation-captures-04",
    "notation-disambiguation-03", "notation-en-passant-02", "opening-knight", "treasure-balance-rook",
    "defense-helper", "tactic-checkmate-01", "endgame-net", "climb-buddy", "masters-05",
  ])("offers seven distinct decisions immediately for %s", id => {
    const keys = Array.from({ length: 7 }, (_, seed) => resolvePracticeQuestion(ref(id, seed)).key);
    expect(new Set(keys).size).toBe(7);
  });

  it("changes which blocker comes first, verdicts, the matching pattern and fork landings", () => {
    const sample = (id: string) => Array.from({ length: 16 }, (_, seed) => resolvePracticeQuestion(ref(id, seed)).mission);
    const blockers = sample("fluency-rook-first-stop").filter(isFluency).map(m => {
      const [[square]] = fluencyAnswers(fluencyDrill(m));
      return m.occupants.find(p => p.square === square)?.type;
    });
    expect(new Set(blockers)).toEqual(new Set(["bishop", "pawn"]));
    const shields = sample("danger-04").flatMap(m => m.kind === "danger"
      ? m.pieces.filter(p => p.color === "white" && !targetSquares(m).includes(p.square)).map(p => p.type) : []);
    expect(new Set(shields)).toEqual(new Set(["rook", "pawn"]));
    for (const m of fluencyCatalog.filter(m => m.task.kind === "legal")) {
      expect(new Set(sample(m.id).filter(isFluency).map(n => fluencyAnswers(fluencyDrill(n))[0][0]))).toEqual(new Set(["yes", "no"]));
    }
    const twins = sample("vision-lab-pattern-01").flatMap(m => m.kind === "vision-lab" ? [m.card] : []);
    expect(new Set(twins.flatMap(visionAnswers).map(answer => answer.kind === "pattern" && answer.value))).toEqual(new Set(["a", "b", "c"]));
    expect(new Set(twins.map(({ board }) => Math.abs(Number(board[0].square[1]) - Number(board[1].square[1])))))
      .toEqual(new Set([1, 2]));
    const forks = sample("fork-03").map(m => solution(m)![0]).map(move => "to" in move && move.to);
    expect(new Set(forks).size).toBeGreaterThanOrEqual(7);
  });
});

describe("#137 AC-01/02/03: local League starts", () => {
  it.each(leagueStages.map((_, i) => i + 1))("replays 100 seeds and every first move for stage %i", number => {
    const base = structuredClone(leagueStages[number - 1]);
    const original = leagueTurn(base, []);
    const keys = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const pick = generateLeagueStart(number, seed);
      if (pick.kind !== "generated") throw new Error(pick.reason);
      expect(pick.seed).toBe(seed);
      expect(pick.generatorVersion).toBe(1);
      expect(generateLeagueStart(number, pick.seed)).toEqual(pick);
      if (keys.has(pick.key)) continue;
      keys.add(pick.key);
      const { stage } = pick;
      expect(stage).toMatchObject({ kind: base.kind, goal: base.goal, hint: base.hint, limit: base.limit });
      const start = leagueTurn(stage, []);
      expect(start.position.turn).toBe(original.position.turn);
      expect(start.position.pieces.map(p => `${p.color}:${p.type}`).sort())
        .toEqual(original.position.pieces.map(p => `${p.color}:${p.type}`).sort());
      const squares = [...start.position.pieces.map(p => p.square), ...start.targets];
      expect(new Set(squares).size).toBe(squares.length);
      expect(start.result).toBeUndefined();
      expect(start.moves.length).toBeGreaterThan(1);
      for (const move of start.moves) {
        const next = leagueTurn(stage, [move]);
        expect(next.position.turn).not.toBe(start.position.turn);
        expect(next.moves.length === 0).toBe(!!next.result);
      }
      if (stage.kind === "race") {
        const line: string[] = [];
        for (let i = 0; i < 5; i++) {
          const turn = leagueTurn(stage, line);
          const move = turn.moves.find(code => i < 2 ? code[0] !== code[2] : code[0] === code[2]);
          if (!move) throw new Error(`No crossing in ${pick.key}`);
          line.push(move);
        }
        expect(leagueTurn(stage, line).result).toEqual({ reason: "finish", winner: "white" });
      } else if (stage.kind === "rook") {
        const [rook, pawn] = stage.pieces;
        const target = rook.square[0] + "4";
        expect(leagueTurn(stage, [rook.square + target, pawn.square + target]).result).toEqual({ reason: "capture", winner: "black" });
      } else if (stage.kind === "collect") {
        const take = (line: string[]) => {
          const turn = leagueTurn(stage, line);
          return turn.moves.find(move => turn.targets.includes(move.slice(2)))!;
        };
        const line: string[] = [];
        while (line.length < 3) line.push(take(line));
        expect(leagueTurn(stage, line).result).toEqual({ reason: "stars", winner: stage.first });
      } else if (number === 5) {
        const file = start.position.pieces.find(p => p.type === "pawn" && p.square[1] === "3")!.square[0];
        const line = [`${file}3${file}2`, file < "e" ? "f6g7" : "c6b7", `${file}2${file}1q`];
        expect(leagueTurn(stage, line).result).toEqual({ reason: "promotion", winner: "black" });
      } else if (number === 6) {
        expect(start.moves.some(move => leagueTurn(stage, [move]).result?.reason === "mate")).toBe(true);
      } else {
        const line = ["b7b5", "c5b6", "a8a7", "b6b7", "a7a6", "b7b8q"];
        expect(leagueTurn(stage, line).result).toEqual({ reason: "promotion", winner: "white" });
      }
    }
    expect(keys.size).toBe([17, 7, 9, 7, 3, 9, 1][number - 1]);
    expect(generateLeagueStart(number, 0xffffffff, keys)).toMatchObject({ kind: "authored", stage: base, reason: "pool-exhausted" });
    keys.delete(generateLeagueStart(number, 0).key);
    expect(generateLeagueStart(number, keys.size, keys)).toEqual(generateLeagueStart(number, 0));
    expect(leagueStages[number - 1]).toEqual(base);
  });

  it("never generates full games or coerces invalid seeds", () => {
    for (const stage of [0, 1.5, 8, 9, 10]) expect(() => generateLeagueStart(stage, 0)).toThrow();
    for (const seed of [-1, 0.5, 2 ** 32]) expect(() => generateLeagueStart(1, seed)).toThrow();
  });
});
