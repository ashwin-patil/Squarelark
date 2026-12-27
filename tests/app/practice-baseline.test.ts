import { describe, expect, it } from "vitest";
import { curriculum } from "../../src/curriculumMap";
import { fluencyCatalog, isGuided, isVision, missionById, movementActivities, registeredMissions, visionLabCatalog, visionRoundIds, worldDefinitions } from "../../src/engine";
import { freshQuestions } from "../../src/freshPractice";
import { beginStandalone, beginVision, turnQuestion } from "../../src/learning";
import { mastersTurn } from "../../src/masters";
import { leagueStages, leagueTurn } from "../../src/miniChessLeague";
import { eventMission, questionMission } from "../../src/practiceInstances";
import { leaguePicker } from "../../src/practiceLeague";
import { practiceQuestionKey } from "../../src/practiceQuestionKey";
import { generatePracticeQuestion } from "../../src/practiceVariants";
import { originalWorlds } from "../fixtures/curriculum";
import { cohorts, fixedPracticeTask, practiceSelections, summarize } from "../fixtures/practiceBaseline";
import { explorer, play, visit } from "../fixtures/recall";

const report = process.env.npm_lifecycle_event === "baseline:practice";

function reportSelections(label: string, picks: ReturnType<typeof practiceSelections>) {
  if (!report) return;
  console.info(label, "Fresh selections only; intentional retries: 0");
  for (const groups of [Map.groupBy(picks, p => p.mode), Map.groupBy(picks, ({ mode, activityId }) =>
    `${mode}: ${curriculum.lookup({ activityId, contentVersion: 1 }).conceptId}`)]) {
    console.table(Object.fromEntries([...groups].map(([name, items]) => [name, summarize(items)])));
  }
}

describe("#135 AC-01: authored board/task inventory", () => {
  it("classifies all registered exercises without changing the live catalog", { timeout: 30_000 }, () => {
    const counts = new Map<string, number>();
    const original = new Set(originalWorlds.map(m => m.id));
    for (const m of registeredMissions) {
      const ref = { activityId: m.id, contentVersion: 1, generatorVersion: 1, seed: 0 } as const;
      const exercise = curriculum.lookup(ref);
      const question = generatePracticeQuestion(ref);
      const starter = original.has(m.id) && !isGuided(m) &&
        (m.kind === "movement" || m.kind === "coordinate" && m.objective === "square");
      const fixed = fixedPracticeTask(m);
      expect(question.kind, m.id).toBe(fixed ? "authored" : "generated");
      if (fixed) expect(question.key).toBe(practiceQuestionKey(m));
      else expect(question.key).not.toBe(practiceQuestionKey(m));
      const policy = fixed ? "fixed" : starter ? "starter" : "extended";
      const group = exercise.mode === "world" ? exercise.worldId : exercise.mode;
      const key = `${group}:${policy}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const rows = [...worldDefinitions.map(w => w.id), "round", "parent", "lab"].map(group =>
      [group, ...["starter", "extended", "fixed"].map(policy => counts.get(`${group}:${policy}`) ?? 0)].join(" "));
    if (report) console.info("Entry / starter / extended / fixed\n" + rows.join("\n"));
    expect(rows).toEqual(["playground 6 18 7", "lines 6 18 6", "jumps 3 11 3", "royals 6 6 6", "vision 0 17 27",
      "treasure 0 17 10", "guardian 0 11 1", "rescue 0 16 2", "patterns 0 20 8", "tactics 0 33 0",
      "thinking 0 3 3", "endgame 0 9 9", "opening 0 9 9", "strategy 0 6 6", "puzzles 0 30 0",
      "round 0 12 0", "parent 0 0 64", "lab 0 24 0"]);
    expect([...counts].filter(([key]) => key.endsWith(":starter")).sort()).toEqual([
      ["jumps:starter", 3], ["lines:starter", 6], ["playground:starter", 6], ["royals:starter", 6],
    ]);
  });

  it("measures the seven authored pass-and-play starts separately from scored questions", () => {
    const starts = () => leagueStages.map(stage => {
      const { position, targets } = leagueTurn(stage, []);
      return JSON.stringify([stage.kind, position.turn, position.pieces, targets, stage.limit]);
    });
    const keys = Array.from({ length: 7 }, starts).flat();
    expect(new Set(keys).size).toBe(7);
    expect(keys.length - new Set(keys).size).toBe(42);
  });

  it("ignores IDs, labels, orientation and enumeration order but not targets, distractors or positions", () => {
    const key = practiceQuestionKey;
    const [m] = movementActivities("knight").filter(m => m.objective === "destinations");
    expect(key({ ...m, id: "different", title: "different", choices: m.choices.toReversed() })).toBe(key(m));
    expect(key({ ...m, choices: [...m.choices.slice(0, 3), "h8"] })).not.toBe(key(m));
    expect(key({ ...m, from: "a1" })).not.toBe(key(m));
    expect(key(missionById("vision-g7"))).toBe(key(missionById("place-02")));
    expect(key(missionById("vision-a4"))).toBe(key(missionById("parent-vision-a4")));
    expect(key(missionById("vision-a4"))).not.toBe(key(missionById("vision-b4")));
    expect(key(missionById("fluency-knight-copy"))).toBe(key({ ...m, from: "b1", objective: "trace", choices: ["c3"] }));
    expect(key(missionById("fluency-rook-copy"))).toBe(key(missionById("move-rook-02")));
    const lab = visionLabCatalog.find(m => m.card.kind === "pattern")!;
    const card = lab.card;
    if (card.kind !== "pattern") throw new Error("Expected a pattern");
    expect(key({ ...lab, card: { ...card, orientation: card.orientation === "white" ? "black" : "white",
      board: card.board.toReversed().map(p => ({ ...p, color: p.color === "white" ? "black" : "white" })),
      choices: card.choices.toReversed() } })).toBe(key(lab));
    const rook = fluencyCatalog.find(m => m.id === "fluency-rook-first-stop")!;
    expect(key({ ...rook, side: rook.side === "white" ? "black" : "white",
      occupants: rook.occupants.map(p => ({ ...p, color: p.color === "white" ? "black" : "white" })) })).toBe(key(rook));
  });
});

describe("#135 AC-01: seven days and consecutive voluntary rounds", () => {
  // Unique / repeats / guided / starter slots, in new, progressing, returning order.
  const expected = {
    puzzles: ["5/16/7/15", "9/12/6/12", "6/15/8/12"],
    adventure: ["28/0/0/0", "28/0/0/0", "27/1/0/0"],
    quick: ["6/29/30/0", "10/25/26/0", "17/18/24/0"],
    big: ["21/42/35/0", "22/41/34/0", "28/35/39/0"],
    world: ["11/52/7/0", "11/52/7/0", "13/50/14/0"],
    piece: ["11/24/7/0", "11/24/7/0", "13/22/13/0"],
    skill: ["4/24/7/0", "4/24/7/0", "4/24/7/0"],
    vision: ["12/16/0/0", "12/16/0/0", "12/16/0/0"],
    lab: ["7/0/0/0", "7/0/0/0", "7/0/0/0"],
    notation: ["7/0/2/0", "7/0/2/0", "7/0/2/0"],
    trail: ["7/0/2/0", "7/0/2/0", "7/0/1/0"],
  };
  it.each(cohorts)("reproduces the %s explorer's authored selections", cohort => {
    const picks = practiceSelections(cohort);
    const groups = Map.groupBy(picks, pick => pick.mode);
    expect([...groups.keys()]).toEqual(Object.keys(expected));
    for (const [mode, results] of Object.entries(expected)) {
      const items = groups.get(mode)!;
      const rounds = Map.groupBy(items, p => p.round);
      expect(rounds.size).toBe(7);
      for (const round of rounds.values()) {
        expect(summarize(round).repeats, mode).toBe(0);
        if (mode === "skill") expect(round).toHaveLength(4);
      }
      const { unique, repeats, guided, starters } = summarize(items);
      expect(`${unique}/${repeats}/${guided}/${starters}`, mode).toBe(results[cohorts.indexOf(cohort)]);
    }
    const daily = picks.filter(p => p.mode === "puzzles" || p.mode === "adventure");
    const immediateRepeats = daily.filter((p, i) => i > 0 && p.mode !== daily[i - 1].mode &&
      practiceQuestionKey(missionById(p.activityId)) === practiceQuestionKey(missionById(daily[i - 1].activityId)));
    expect(immediateRepeats).toHaveLength(3);
    expect(summarize(daily).unique).toBe({ new: 30, progressing: 33, returning: 31 }[cohort]);
    if (report) console.info("Both daily modes", summarize(daily), "immediate cross-mode repeats", immediateRepeats.length);
    reportSelections(`Authored ${cohort}`, picks);
  });
});

describe("#138 AC-01: fresh boards on the same routes", () => {
  it.each(cohorts)("compares the %s explorer's saved tasks with the authored baseline", { timeout: 30_000 }, cohort => {
    const before = practiceSelections(cohort);
    const picks = practiceSelections(cohort, true);
    const route = ({ mode, round, role, activityId }: typeof picks[number]) => [mode, round, role, activityId];
    expect(picks.map(route)).toEqual(before.map(route));
    const daily = picks.filter(p => p.mode === "puzzles" || p.mode === "adventure");
    const key = (p: typeof picks[number]) => practiceQuestionKey(p.mission);
    const boundaries = daily.filter((p, i) => i && p.mode !== daily[i - 1].mode && key(p) === key(daily[i - 1]));
    const groups = Map.groupBy(picks, p => p.mode);
    if (report) console.info("Fresh", cohort, summarize(daily), "immediate cross-mode repeats", boundaries.length);
    reportSelections(`Live ${cohort}`, picks);
    expect(boundaries.map(p => p.activityId)).toEqual([]);
    for (const [mode, items] of groups) {
      for (const round of Map.groupBy(items, p => p.round).values()) expect(summarize(round).repeats, mode).toBe(0);
      expect(summarize(items).unique, mode).toBeGreaterThanOrEqual(summarize(before.filter(p => p.mode === mode)).unique);
    }
    expect(summarize(groups.get("vision")!).unique).toBe(28);
    expect(summarize(daily).unique).toBe({ new: 43, progressing: 44, returning: 43 }[cohort]);
    expect(summarize(picks).unsafe).toBe(0);
  });

  it("cycles the actual League positions without repeating before exhaustion", () => {
    const pick = leaguePicker();
    const counts = leagueStages.map((_, i) => {
      const starts = Array.from({ length: 7 }, () => pick(i + 1));
      const keys = starts.map(({ stage }) => {
        const { position, targets } = leagueTurn(stage, []);
        return JSON.stringify([stage.kind, position.turn, position.pieces, targets, stage.limit]);
      });
      expect(keys.some((key, index) => key === keys[index - 1])).toBe(false);
      return new Set(keys).size;
    });
    expect(counts).toEqual([7, 7, 7, 7, 4, 7, 2]);
    if (report) console.info("Fresh League starts by stage", counts);
  });

  const families = Map.groupBy(registeredMissions.filter(m => !fixedPracticeTask(m) && !isVision(m.id)), m => m.kind);
  it.each([...families])("uses every available relationship up to seven per %s activity", { timeout: 60_000 }, (kind, missions) => {
    const sizes = [];
    for (const base of missions) {
      let state = explorer();
      const keys: string[] = [];
      const available = new Set([practiceQuestionKey(base)]);
      for (let seed = 0; seed < 7; seed++) {
        available.add(generatePracticeQuestion({ activityId: base.id, contentVersion: 1, generatorVersion: 1, seed }).key);
        state = beginStandalone(state, state.activeId!, base.id, freshQuestions(state.profiles[0], visit, "standalone"));
        const question = turnQuestion(state.profiles[0], base.id, { standalone: true });
        const turn = { standalone: true, question };
        const mission = questionMission(base.id, question);
        let mastersMove;
        if (mission.kind === "masters") {
          mastersMove = mastersTurn(mission).answers[0].lan;
          if (mission.replies) {
            state = play(state, base.id, visit, { ...turn, mastersMove, outcome: "progress" });
            mastersMove = mastersTurn(mission, mastersMove).answers[0].lan;
          }
        }
        state = play(state, base.id, visit, { ...turn, mastersMove });
        const played = eventMission(state.profiles[0].history.at(-1)!);
        expect(played.id).toBe(base.id);
        keys.push(practiceQuestionKey(played));
      }
      const unique = new Set(keys).size;
      expect(unique, base.id).toBe(Math.min(7, available.size));
      expect(keys.some((k, i) => k === keys[i - 1]), base.id).toBe(false);
      sizes.push(unique);
    }
    if (report) console.info(kind, {
      activities: sizes.length, seven: sizes.filter(n => n === 7).length, constrained: sizes.filter(n => n < 7).length,
      unique: sizes.reduce((a, b) => a + b, 0), exhaustedRepeats: sizes.reduce((a, b) => a + 7 - b, 0),
    });
  });

  it("rotates each of the twelve marker slots through seven different actual targets", () => {
    let state = explorer();
    for (let i = 0; i < 21; i++) {
      state = beginVision(state, state.activeId!, freshQuestions(state.profiles[0], visit));
      const round = state.profiles[0].vision.round!;
      const turn = { visionRoundId: round.id };
      for (const id of visionRoundIds(round.index)) {
        state = play(state, id, visit, { ...turn, question: turnQuestion(state.profiles[0], id, turn) });
      }
    }
    const events = state.profiles[0].history;
    const slots = Map.groupBy(events, event => event.activityId);
    expect(slots.size).toBe(12);
    for (const attempts of slots.values()) {
      expect(new Set(attempts.map(e => practiceQuestionKey(eventMission(e)))).size).toBe(7);
    }
  });
});
