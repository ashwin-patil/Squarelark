import { createProfile, emptyState, recordEvent, type LearningState, type RecordInput } from "../../src/learning";

export const start = "2028-02-28";
export const visit = { today: start, sessionId: "visit" };
export const returning = { today: "2028-02-29", sessionId: "return" };

export function play(
  state: LearningState, activityId: string, { today, sessionId } = visit,
  options: Partial<RecordInput> = {},
) {
  const learner = state.profiles.find(profile => profile.id === state.activeId)!;
  return recordEvent(state, learner.id, {
    id: `turn-${learner.history.length}`, activityId, sessionId,
    assistance: "independent", outcome: "completed", now: new Date(`${today}T12:00:00`), ...options,
  });
}

export const explorer = () => createProfile(emptyState(), "Scout", "owl");

// Expected local calendar days, independent of the scheduler's date arithmetic.
export const calendar = [
  [start, 1, "2028-02-29"],
  ["2028-02-29", 3, "2028-03-03"],
  ["2028-03-03", 7, "2028-03-10"],
  ["2028-03-10", 14, "2028-03-24"],
  ["2028-03-24", 30, "2028-04-23"],
  ["2028-04-23", 30, "2028-05-23"],
] as const;
