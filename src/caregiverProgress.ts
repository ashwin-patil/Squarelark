import { curriculum } from "./curriculumMap";
import type { Learner } from "./learning";
import { planPracticeWithEvidence, practiceSkills, type PracticeScope } from "./practice";
import { recallWithEvidence } from "./recall";

type ExampleKind = "unknown" | "supported" | "completion-only" | "independent" | "delayed";
type Example = { eventId: string; kind: ExampleKind };
const practiceConcepts = new Set(practiceSkills.map(skill => skill.id));
const recentExampleLimit = 3;

export function caregiverProgress(profile: Learner, clock: Parameters<typeof recallWithEvidence>[1]) {
  const { concepts, queue, independentEvents } = recallWithEvidence(profile, clock);
  const delayed = new Set(concepts.flatMap(({ evidence }) => evidence.delayed));
  const modernAttempts = new Set<string>();
  const modernCompletions = new Set<string>();
  const examplesByConcept = new Map<string, Example[]>();
  const { set: recommendation, evidence: recommendationEvidence } = planPracticeWithEvidence(profile, clock, "quick");

  for (const event of profile.history.toReversed()) {
    const { conceptId, mode, variant, format } = curriculum.lookup(event);
    if (mode === "parent" || event.diagnostic === "progress") continue;
    if (event.diagnostic) modernAttempts.add(conceptId);
    if (event.outcome !== "completed") continue;
    if (event.diagnostic) modernCompletions.add(conceptId);

    const examples = examplesByConcept.get(conceptId) ?? [];
    if (examples.length >= recentExampleLimit) continue;
    let kind: ExampleKind;
    if (!event.diagnostic) kind = "unknown";
    else if (delayed.has(event.id)) kind = "delayed";
    else if (independentEvents.has(event.id)) kind = "independent";
    else if (event.assistance !== "independent" || variant.kind === "guided" || format === "piece") kind = "supported";
    else kind = "completion-only";
    examples.push({ eventId: event.id, kind });
    examplesByConcept.set(conceptId, examples);
  }

  return {
    skills: concepts.map(({ conceptId, level }) => ({
      conceptId,
      readiness: !modernAttempts.has(conceptId) ? null
        : level === "Learning" && !modernCompletions.has(conceptId) ? "Discovered" : level,
      examples: examplesByConcept.get(conceptId) ?? [],
    })),
    due: queue.map(({ conceptId, reason, explanation }) => ({
      conceptId, reason, explanation,
      practiceScope: practiceConcepts.has(conceptId) ? { kind: "skill", id: conceptId } satisfies PracticeScope : null,
    })),
    recommendation,
    recommendationEvidence,
  };
}
