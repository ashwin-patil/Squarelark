import { z } from "zod";
import { isVision, missionById } from "./engine";
import type { Learner, LearningEvent } from "./learning";
import { practiceQuestionKey } from "./practiceQuestionKey";
import {
  practiceQuestionRefSchema, resolvePracticeQuestion, type generatePracticeQuestion, type PracticeQuestionRef,
} from "./practiceVariants";

export const questionsSchema = z.array(practiceQuestionRefSchema).min(1).refine(
  refs => new Set(refs.map(ref => ref.activityId)).size === refs.length, "Duplicate saved Practice question.",
);
type Checkpoint = { questions?: PracticeQuestionRef[] };
export type SupplyQuestion = (activityId: string, index: number, ids: readonly string[]) => ReturnType<typeof generatePracticeQuestion> | undefined;

export function sameQuestion(a?: PracticeQuestionRef, b?: PracticeQuestionRef) {
  return a?.activityId === b?.activityId && a?.contentVersion === b?.contentVersion &&
    a?.generatorVersion === b?.generatorVersion && a?.seed === b?.seed;
}

export function questionFor(set: Checkpoint | null | undefined, activityId: string) {
  return set?.questions?.find(ref => ref.activityId === activityId);
}

export function questionMission(activityId: string, question?: PracticeQuestionRef) {
  if (!question) return missionById(activityId);
  if (question.activityId !== activityId) throw new Error("Saved question does not match its activity.");
  return resolvePracticeQuestion(question).mission;
}

export function validateQuestions(set: Checkpoint, ids?: readonly string[]) {
  for (const ref of set.questions ?? []) {
    if (ids ? !ids.includes(ref.activityId) : isVision(ref.activityId)) throw new Error("Unexpected saved question.");
    resolvePracticeQuestion(ref);
  }
}

// Selection happens only at creation. Never persist supplied missions, comparison keys or request seeds.
export function pinQuestions(ids: readonly string[], supply?: SupplyQuestion): Checkpoint {
  if (!supply) return {};
  const questions = ids.flatMap((id, index) => {
    const result = supply(id, index, ids);
    if (result?.kind !== "generated") return [];
    const { ref, key } = resolvePracticeQuestion(result.ref);
    if (ref.activityId !== id || key !== result.key) throw new Error("Generated question does not match the selected activity.");
    return [ref];
  });
  return questions.length ? { questions: questionsSchema.parse(questions) } : {};
}

export function eventMission(event: LearningEvent) {
  return questionMission(event.activityId, event.question);
}

export function recentQuestionKeys(profile: Pick<Learner, "history">) {
  const keys = new Set<string>();
  for (const event of profile.history.slice(-32)) {
    if (event.question && event.question.activityId !== event.activityId) throw new Error("Saved question does not match its activity.");
    const key = event.question ? resolvePracticeQuestion(event.question).key : practiceQuestionKey(missionById(event.activityId));
    keys.delete(key);
    keys.add(key);
  }
  return keys;
}
