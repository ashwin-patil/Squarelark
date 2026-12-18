import { originalDaily, originalWorlds, rounds } from "./curriculum";
import type { Learner, LearningState } from "../../src/learning";

export function beforePrizeReceipts(profile: Learner): Omit<Learner, "viewedPrizeIds"> {
  const legacy: Omit<Learner, "viewedPrizeIds"> & { viewedPrizeIds?: string[] } = { ...profile };
  delete legacy.viewedPrizeIds;
  return legacy;
}

// Raw wire records, not exports made with today's profile, award or migration code.
const fern = { id: "fern", name: "Fern", avatar: "owl" };
const moss = { id: "moss", name: "Moss", avatar: "frog" };
const localDate = "2026-12-01";
const timestamp = `${localDate}T12:00:00.000Z`;
const base = { activeId: fern.id, revision: 7 };
const defaults = {
  pendingHelp: {}, badges: [], milestones: ["days-1"], adventure: null,
  settings: { paused: false, sessionLength: 4 },
};

function completion(activityId: string, sessionId: string, skill: string, assistance = "independent") {
  return {
    id: `${sessionId}:${activityId}`, activityId, title: `Saved ${activityId}`, contentVersion: 1, skills: [skill],
    timestamp, localDate, timezoneOffset: 0, sessionId, assistance, outcome: "completed", mode: "digital",
  };
}

const v1 = {
  version: 1, activeId: fern.id, profiles: [
    { ...fern, completed: { "knight-01": "hinted" } },
    { ...moss, completed: { "piece-01": "independent" } },
  ],
};
const jumps = ["knight-01", "knight-02", "knight-03"].map((id, i) => completion(id, i < 2 ? "first" : "return", "knight"));
const daily = {
  ...defaults, ...fern, introduced: ["piece", "knight"],
  history: [...jumps, completion("piece-01", "outing", "pieces")],
  completed: { "knight-01": "independent", "knight-02": "independent", "knight-03": "independent", "piece-01": "independent" },
  badges: [{ id: "knight", evidence: jumps.map(e => e.id), awardedAt: timestamp }],
  pendingHelp: { "piece-02": "hinted" },
  adventure: { id: "outing", localDate, missionIds: ["piece-01", "piece-02", "piece-03", "piece-04"], cursor: 1, introducedKind: "piece" },
};
const paused = {
  ...defaults, ...moss, settings: { paused: true, sessionLength: 5 }, introduced: ["piece"],
  history: [completion("piece-02", "other", "pieces", "hinted")], completed: { "piece-02": "hinted" },
};
const v2 = { ...base, version: 2, profiles: [daily, paused] };

const foundations = ["file-01", "rank-01", "shade-01", "square-01"];
const partial = {
  ...daily, introduced: [...daily.introduced, "coordinate"],
  history: [
    ...daily.history, ...foundations.map(id => completion(id, "garden", "board", "demonstrated")),
    { ...completion("vision-a4", "garden", "board"), vision: { orientation: "black", roundId: "markers" } },
  ],
  completed: { ...daily.completed, ...Object.fromEntries(foundations.map(id => [id, "demonstrated"])), "vision-a4": "independent" },
  pendingHelp: { ...daily.pendingHelp, "vision-b4": "demonstrated" },
  vision: { orientation: "black", round: { id: "markers", index: 0, cursor: 1 } },
};
const v3 = { ...base, version: 3, profiles: [partial, { ...paused, vision: { orientation: "white", round: null } }] };

// Numeric positions belong to this route, not whatever journey is registered at test time.
export const v4Route = [
  ...foundations, "vision-round",
  "notation-pawns-01", "notation-captures-01", "notation-disambiguation-01", "notation-numbers-01",
  "piece-04", "move-pawn-01", "piece-02", "move-rook-01", "piece-01", "move-knight-01",
  "piece-03", "move-bishop-01", "piece-05", "move-queen-01", "piece-06", "move-king-01",
  "knight-01", "rook-01", "bishop-01", "pawn-01", "danger-01",
  "interaction-attack-01", "interaction-defend-01", "interaction-trade-01", "interaction-gambit-01", "fork-01",
  "tactic-pin-01", "tactic-skewer-01", "tactic-battery-01", "tactic-discovered-01",
  "tactic-check-01", "tactic-checkmate-01", "tactic-stalemate-01", "tactic-king-safety-01",
];
const finishedHistory = v4Route.map((id, journeyPosition) => {
  const place = { journeyPosition, journeyRun: 0 };
  if (id === "vision-round") return rounds[0].map((square, i) => ({
    ...completion(`vision-${square}`, "path", "board", "demonstrated"),
    vision: { orientation: "white", mode: "round", roundId: "full" }, ...(i === 3 ? place : {}),
  }));
  const skill = originalWorlds.find(m => m.id === id)!.skill;
  return [{ ...completion(id, "path", skill, "demonstrated"), ...place }];
}).flat();
const finished = {
  ...defaults, ...moss, history: finishedHistory, notationStage: "records",
  introduced: ["coordinate", "notation", "piece", "movement", "knight", "rook", "bishop", "pawn", "danger", "interaction", "fork", "tactic"],
  completed: Object.fromEntries(finishedHistory.map(e => [e.activityId, e.assistance])),
  vision: { orientation: "white", showCoordinates: true, round: { id: "full", index: 0, cursor: 4 } },
  journey: { start: 0, cursor: 39, outingProgress: 3, run: 0 },
};
const inRound = {
  ...partial, notationStage: "complete", vision: { ...partial.vision, showCoordinates: false },
  history: partial.history.map(e => {
    if ("vision" in e) return { ...e, vision: { ...e.vision, mode: "round" } };
    const index = foundations.indexOf(e.activityId);
    return index < 0 ? e : { ...e, journeyPosition: index, journeyRun: 0 };
  }),
  journey: { start: 0, cursor: 4, outingProgress: 0, run: 0 },
};
const v4 = { ...base, version: 4, profiles: [inRound, finished] };
const replayed = {
  ...v4, activeId: moss.id, profiles: [inRound, {
    ...finished, journey: { start: 0, cursor: 1, outingProgress: 1, run: 1 },
    history: [...finishedHistory, { ...completion("file-01", "again", "board", "demonstrated"), journeyPosition: 0, journeyRun: 1 }],
  }],
};
const legacyPair = {
  ...v4, profiles: [{
    ...inRound, history: [
      { ...jumps[0], id: "unclassified", outcome: "practice" },
      ...inRound.history,
      { ...completion("piece-02", "outing", "pieces", "hinted"), id: "unfinished", outcome: "practice" },
    ],
  }, finished],
};
export const classicStart = {
  ...base, revision: 0, version: 5, profiles: [{
    ...defaults, ...fern, history: [], milestones: [], introduced: [], completed: {}, notationStage: "basics",
    vision: { orientation: "white", showCoordinates: true, round: null },
    journey: { start: 0, cursor: 0, outingProgress: 0, run: 0 },
  }],
};
const v5 = {
  ...base, version: 5, profiles: [{
    ...inRound, adventure: null,
    history: [
      ...inRound.history.slice(0, -1),
      { ...completion("vision-a4", "garden", "board"), id: "miss", outcome: "practice", diagnostic: "wrong-answer",
        vision: { orientation: "black", roundId: "markers", mode: "round" } },
      { ...inRound.history.at(-1)!, diagnostic: "solved" },
    ],
  }, {
    ...finished, journey: { start: 0, cursor: 1, outingProgress: 1, run: 1 },
    history: [...finishedHistory, { ...completion("file-01", "again", "board", "demonstrated"),
      diagnostic: "solved", journeyPosition: 0, journeyRun: 1 }],
  }],
};
export const saves = { v1, v2, v3, v4, replayed, legacyPair, v5 };

const pendingRookHistory = ["rook-01", "rook-02", "rook-03"].map((id, i) =>
  completion(id, i < 2 ? "first" : "return", "rook"));
export const pendingRookBadge = {
  version: 6, revision: 0, activeId: fern.id, profiles: [{
    ...defaults, ...fern, history: pendingRookHistory,
    completed: Object.fromEntries(pendingRookHistory.map(event => [event.activityId, "independent"])),
    introduced: ["rook"], notationStage: "complete",
    vision: { orientation: "white", showCoordinates: true, round: null },
    journey: { start: 0, cursor: 0, outingProgress: 0, run: 0 },
  }],
};

export function dailyHistory(withPair: boolean) {
  const history = originalDaily.filter(m => m.id !== "rook-05").map(m =>
    completion(m.id, "first", m.skill, m.guided ? "demonstrated" : "independent"));
  if (withPair) {
    const solve = completion("rook-05", "return", "rook");
    history.push({ ...solve, id: "pair", outcome: "practice" }, solve);
  }
  return {
    ...base, version: 4, profiles: [{
      ...inRound, history, badges: [], adventure: null, pendingHelp: {},
      introduced: ["piece", "coordinate", "knight", "rook", "bishop", "danger", "fork", "pawn"],
      completed: Object.fromEntries(history.map(e => [e.activityId, e.assistance])),
      vision: { orientation: "white", round: null },
      journey: { start: 0, cursor: 0, outingProgress: 0, run: 0 },
    }],
  };
}

export async function seedProgress(saved: unknown) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("squarelark", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("progress");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("progress", "readwrite");
      tx.objectStore("progress").put(saved, "local");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function readProgress(): Promise<LearningState> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("squarelark", 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<LearningState>((resolve, reject) => {
      const read = db.transaction("progress").objectStore("progress").get("local");
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    });
  } finally { db.close(); }
}
