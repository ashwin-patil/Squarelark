import { describe, expect, it } from "vitest";
import { caregiverProgress } from "../../src/caregiverProgress";
import { migrate, type Learner, type LearningState } from "../../src/learning";
import { planPractice } from "../../src/practice";
import { recallFor } from "../../src/recall";
import { saves } from "../fixtures/progress";
import { explorer, play, returning, visit } from "../fixtures/recall";

const guided = "move-knight-01", trace = "move-knight-02", transfer = "move-knight-04";
const learner = (state: LearningState) => state.profiles[0];
const project = (state: LearningState, clock = returning) => caregiverProgress(learner(state), clock);
const knight = (state: LearningState, clock = returning) =>
  project(state, clock).skills.find(skill => skill.conceptId === "movement.knight");

describe("SQ-16 AC-01: caregiver progress", () => {
  it("does not infer readiness from empty history, undated keepsakes, or in-progress moves", () => {
    for (const state of [
      explorer(), migrate(saves.v1), play(explorer(), "rook-01", visit, { outcome: "progress" }),
      play(explorer(), "parent-vision-a4", visit, { visionMode: "parent" }),
    ]) {
      expect(project(state)).toMatchObject({
        skills: [], due: [], recommendation: { suggestion: { kind: "starter" } },
      });
    }
  });

  it("shows imported journal rows without upgrading their old independence labels to readiness", () => {
    const state = migrate(saves.legacyPair);
    const profile = learner(state);
    const projected = project(state);
    expect(projected.skills.length).toBeGreaterThan(0);
    for (const skill of projected.skills) {
      expect(skill.readiness).toBeNull();
      expect(skill.examples.length).toBeGreaterThan(0);
      for (const example of skill.examples) {
        expect(example.kind).toBe("unknown");
        expect(profile.history.find(event => event.id === example.eventId)?.outcome).toBe("completed");
      }
    }
    expect(projected.due).toContainEqual(expect.objectContaining({
      reason: expect.objectContaining({ kind: "legacy" }),
      explanation: "Revisit an earlier activity to see what you remember.",
    }));
  });

  it("does not convert an old completion into modern evidence after a new unsuccessful try", () => {
    const state = migrate(saves.v4);
    const profile = state.profiles[1];
    const next = play({ ...state, activeId: profile.id }, "rook-01", visit, { outcome: "unsolved" });
    expect(caregiverProgress(next.profiles[1], returning).skills).toContainEqual(expect.objectContaining({
      conceptId: "movement.rook-route", readiness: "Discovered",
      examples: [expect.objectContaining({ kind: "unknown" })],
    }));
  });

  it("shows guided, hinted and visible-answer completions as supported, not independent recall", () => {
    const state = play(play(play(explorer(), guided), trace, visit, { assistance: "hinted" }), "piece-01");
    const projected = project(state);
    expect(knight(state)).toMatchObject({
      readiness: "Learning",
      examples: [{ kind: "supported", eventId: "turn-1" }, { kind: "supported", eventId: "turn-0" }],
    });
    expect(projected.skills).toContainEqual(expect.objectContaining({
      conceptId: "recognition.knight", readiness: "Learning",
      examples: [expect.objectContaining({ kind: "supported", eventId: "turn-2" })],
    }));
    expect(projected.due).toContainEqual(expect.objectContaining({
      conceptId: "movement.knight", reason: { kind: "assisted", eventId: "turn-1" },
      explanation: "You had help earlier. Try it at your own pace.",
    }));
  });

  it("keeps a quick correction separate from independent evidence and links the retry to the miss", () => {
    const miss = play(explorer(), trace, visit, { outcome: "bad-trace" });
    const corrected = play(miss, trace);
    expect(knight(corrected)).toMatchObject({
      readiness: "Learning",
      examples: [{ kind: "completion-only", eventId: "turn-1" }],
    });
    expect(project(corrected).due).toMatchObject([{
      conceptId: "movement.knight", reason: { kind: "retry", eventId: "turn-0" },
      explanation: "Another day is a chance to try again.",
    }]);
    expect(project(corrected).recommendation).toMatchObject({
      suggestion: { kind: "difficulty", conceptId: "movement.knight" },
    });
    expect(project(corrected)).toMatchObject({
      recommendationEvidence: { eventId: "turn-0", explanation: "Another day is a chance to try again." },
    });
  });

  it("links a non-due recommendation to the planner's assisted miss, not another due concept or later activity", () => {
    let state = play(explorer(), "rook-01");
    state = play(state, "bishop-03", returning, { outcome: "illegal-move", assistance: "hinted" });
    state = play(state, "piece-01", returning);
    expect(project(state)).toMatchObject({
      due: [{ conceptId: "movement.rook-route", reason: { eventId: "turn-0" } }],
      recommendation: { suggestion: { kind: "difficulty", conceptId: "movement.bishop-route" } },
      recommendationEvidence: {
        eventId: "turn-1", explanation: "Another board can help after a recent difficult attempt.",
      },
    });
  });

  it("keeps recent assistance, independent work and delayed recall distinct with exact journal links", () => {
    const early = play(play(explorer(), trace), transfer);
    expect(knight(early)).toMatchObject({
      readiness: "Growing",
      examples: [{ kind: "independent", eventId: "turn-1" }, { kind: "independent", eventId: "turn-0" }],
    });
    const discovered = play(early, trace, returning);
    const supported = play(discovered, transfer, returning, { assistance: "demonstrated" });
    expect(knight(supported)).toMatchObject({
      readiness: "Remembered",
      examples: [
        { kind: "supported", eventId: "turn-3" }, { kind: "delayed", eventId: "turn-2" },
        { kind: "independent", eventId: "turn-1" },
      ],
    });
  });

  it("uses the SQ-11 reason, not the most recent journal row, and keeps the existing quick set", () => {
    const state = play(play(explorer(), trace), transfer);
    const profile = learner(state);
    const [{ conceptId, reason, explanation, activityId }] = recallFor(profile, returning).queue;
    expect(reason).toMatchObject({ kind: "interval", eventId: "turn-0" });
    expect(project(state)).toMatchObject({
      due: [{ conceptId, reason, explanation, practiceScope: { kind: "skill", id: conceptId } }],
      recommendation: planPractice(profile, returning, "quick"),
      recommendationEvidence: { eventId: reason.eventId, explanation },
    });
    const scope = project(state).due[0].practiceScope;
    expect(planPractice(profile, returning, "quick", scope ?? undefined).activityIds[0]).toBe(activityId);
  });

  it("projects only the supplied explorer and does not change saved state", () => {
    const populated = play(explorer(), trace);
    const untouched: Learner = structuredClone(learner(populated));
    expect(caregiverProgress(learner(populated), returning).skills).not.toEqual(project(explorer()).skills);
    expect(learner(populated)).toEqual(untouched);
  });
});
