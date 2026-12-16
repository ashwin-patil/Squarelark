import { z } from "zod";
import catalog from "../content/first-adventure.json";

const files = "abcdefgh";
const ranks = "87654321";
export const squares = [...ranks].flatMap((rank) => [...files].map((file) => file + rank));
export const orientations = ["white", "black"] as const;
export type Orientation = (typeof orientations)[number];
const flippedSquares = squares.toReversed();
export const boardSquares = (orientation: Orientation) => orientation === "white" ? squares : flippedSquares;

export function isDark(square: string) {
  return (files.indexOf(square[0]) + Number(square[1])) % 2 === 1;
}

export function canJump(from: string, to: string) {
  if (!squares.includes(from) || !squares.includes(to)) return false;
  const file = Math.abs(files.indexOf(from[0]) - files.indexOf(to[0]));
  const rank = Math.abs(Number(from[1]) - Number(to[1]));
  return file * rank === 2;
}

const square = z.string().regex(/^[a-h][1-8]$/);
const piece = z.enum(["king", "queen", "rook", "bishop", "knight", "pawn"]);
const activityFields = { id: z.string().min(1), title: z.string().min(1), instruction: z.string().min(1), hint: z.string().min(1) };
const activity = z.discriminatedUnion("kind", [
  z.strictObject({ ...activityFields, kind: z.literal("piece"), choices: z.array(piece).min(2), answer: piece }),
  z.strictObject({ ...activityFields, kind: z.literal("coordinate"), target: square }),
  z.strictObject({ ...activityFields, kind: z.literal("knight"), from: square, target: square, decoys: z.array(square) }),
]);

export function validateActivities(input: unknown) {
  const missions = z.array(activity).parse(input);
  const ids = new Set<string>();
  for (const mission of missions) {
    if (ids.has(mission.id)) throw new Error(`Duplicate activity: ${mission.id}`);
    ids.add(mission.id);
    if (mission.kind === "piece" && (!mission.choices.includes(mission.answer) || new Set(mission.choices).size !== mission.choices.length)) {
      throw new Error(`Invalid piece choices: ${mission.id}`);
    }
    if (mission.kind === "knight") {
      const positions = [mission.from, mission.target, ...mission.decoys];
      if (new Set(positions).size !== positions.length || !canJump(mission.from, mission.target) ||
          mission.decoys.some((decoy) => canJump(mission.from, decoy))) {
        throw new Error(`Expected one reachable pawn and no overlapping pieces: ${mission.id}`);
      }
    }
  }
  return missions;
}

export const activities = validateActivities(catalog);

const assistance = z.enum(["independent", "hinted", "demonstrated"]);
const profileSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  avatar: z.string(),
  completed: z.record(z.string(), assistance),
});
const stateSchema = z.strictObject({
  version: z.literal(1),
  activeId: z.string().nullable(),
  profiles: z.array(profileSchema),
}).refine(({ profiles, activeId }) =>
  new Set(profiles.map(({ id }) => id)).size === profiles.length &&
  (activeId === null || profiles.some(({ id }) => id === activeId)), "Invalid profile references");
export type State = z.infer<typeof stateSchema>;

export function addProfile(state: State, name: string, avatar: string): State {
  const id = crypto.randomUUID();
  return {
    ...state,
    activeId: id,
    profiles: [...state.profiles, {
      id,
      name: name.trim().slice(0, 24) || `Explorer ${state.profiles.length + 1}`,
      avatar,
      completed: {},
    }],
  };
}

export function finish(state: State, profileId: string, activityId: string, mode: z.infer<typeof assistance>): State {
  const profile = state.profiles.find(({ id }) => id === profileId);
  if (!profile || !activities.some(({ id }) => id === activityId)) throw new Error("Cannot save an unknown profile or activity.");
  if (Object.hasOwn(profile.completed, activityId)) return state;
  return {
    ...state,
    profiles: state.profiles.map((entry) => entry === profile ? {
      ...entry, completed: { ...entry.completed, [activityId]: mode },
    } : entry),
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("squarelark", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("progress");
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Close other Squarelark tabs and try again."));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

async function progressTransaction<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("progress", mode);
      const request = operation(transaction.objectStore("progress"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error("Progress transaction aborted."));
    });
  } finally {
    db.close();
  }
}

export async function load(): Promise<State> {
  const data: unknown = await progressTransaction("readonly", (store) => store.get("local"));
  return data === undefined ? { version: 1, activeId: null, profiles: [] } : stateSchema.parse(data);
}

export async function save(state: State): Promise<void> {
  const validated = stateSchema.parse(state);
  await progressTransaction("readwrite", (store) => store.put(validated, "local"));
}
