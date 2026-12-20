import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WorldTrail } from "../../src/components/journey-map/WorldTrail";
import { visionRoundIds, worldDefinitions } from "../../src/engine";
import { beginVision, createProfile, emptyState, exportBackup, importBackup, recordEvent, type RecordInput } from "../../src/learning";
import { worldTrailFollowUp, worldTrailFor } from "../../src/worldTrails";

const explorer = () => createProfile(emptyState(), "Moss", "frog");

function play(state: ReturnType<typeof explorer>, activityId: string, input: Partial<RecordInput> = {}) {
  const id = state.activeId!;
  return recordEvent(state, id, {
    id: `${activityId}-${state.profiles.find(p => p.id === id)!.history.length}`,
    activityId, sessionId: "world-visit", outcome: "completed", assistance: "independent", ...input,
  });
}

describe("world trail projection (SQ-39)", () => {
  it("offers a next stop in all 15 published worlds and an explicit final boundary", () => {
    const profile = explorer().profiles[0];
    expect(worldDefinitions).toHaveLength(15);
    for (const [index, world] of worldDefinitions.entries()) {
      const trail = worldTrailFor(world.id, profile);
      expect(trail.next?.status).toBe("current");
      expect(trail.nearby).toContain(trail.next);
      expect(trail.nearby.length).toBeLessThanOrEqual(5);
      expect(trail.nextWorld?.id).toBe(worldDefinitions[index + 1]?.id);
      expect(new Set(trail.stops.map(stop => stop.id)).size).toBe(trail.stops.length);
      const ids = trail.stops.flatMap(stop => stop.kind === "mission" ? [stop.mission.id] : []);
      expect(new Set(ids)).toEqual(new Set(world.activities.map(mission => mission.id)));
    }
  });

  it("puts guided boards first and preserves named follow-ups without locking independent boards", () => {
    const profile = explorer().profiles[0];
    for (const [world, guide, next] of [
      ["patterns", "climb-pocket", "climb-leaf"],
      ["thinking", "strategy-knight-room", "strategy-knight-room-apply"],
      ["endgame", "endgame-friend", "endgame-neighbor"],
    ] as const) {
      const { stops } = worldTrailFor(world, profile);
      const before = stops.find(stop => stop.id === guide);
      const after = stops.find(stop => stop.id === next);
      expect(before).toBeDefined();
      expect(after).toBeDefined();
      expect(after!.number).toBeGreaterThan(before!.number);
      expect(worldTrailFollowUp(world, guide)?.id).toBe(next);
    }
  });

  it("projects earned progress after restoring a profile, independently of another explorer and the saved Journey", () => {
    const start = explorer();
    const initial = worldTrailFor("playground", start.profiles[0]);
    expect(initial.next?.kind).toBe("mission");
    const solved = play(start, initial.next!.id);
    expect(solved.profiles[0].journey).toEqual(start.profiles[0].journey);
    const withTwo = createProfile(solved, "Fern", "owl");
    const restored = importBackup(exportBackup(withTwo), withTwo.revision);
    const moss = restored.profiles.find(p => p.id === start.activeId)!;
    const fern = restored.profiles.find(p => p.id === withTwo.activeId)!;
    const advanced = worldTrailFor("playground", moss);
    expect(advanced.completed).toBe(1);
    expect(advanced.next?.id).not.toBe(initial.next!.id);
    expect(advanced.stops[0].status).toBe("completed");
    expect(worldTrailFor("playground", fern)).toEqual(initial);
    expect(restored).toEqual(withTwo);
  });

  it("treats Vision as one round, not independent markers, and keeps notation optional", () => {
    const fresh = explorer();
    let state = beginVision(fresh, fresh.activeId!);
    const round = state.profiles[0].vision.round!;
    const ids = visionRoundIds(round.index);
    for (const activityId of ids.slice(0, -1)) state = play(state, activityId, { visionRoundId: round.id });
    const partial = worldTrailFor("vision", state.profiles[0]);
    expect(partial.completed).toBe(0);
    expect(partial.next).toMatchObject({ kind: "vision-round", status: "current", resume: true });
    state = play(state, ids.at(-1)!, { visionRoundId: round.id });
    const finished = worldTrailFor("vision", state.profiles[0]);
    expect(finished.completed).toBe(1);
    expect(finished.next).toBeUndefined();
    expect(finished.stops[0]).toMatchObject({ kind: "vision-round", status: "completed" });
    expect(finished.stops.slice(1).every(stop => stop.kind === "mission" && stop.mission.kind === "notation" && stop.optional)).toBe(true);
    expect(state.profiles[0].journey).toEqual(fresh.profiles[0].journey);
  });

  it("finds an interrupted optional Masters puzzle even after a previous completion", () => {
    let state = play(explorer(), "masters-21", { outcome: "progress", mastersMove: "a1a8" });
    state = play(state, "masters-21", { mastersMove: "a8e8" });
    state = play(state, "masters-21", { outcome: "progress", mastersMove: "a1a8" });
    const reloaded = importBackup(exportBackup(state), state.revision);
    const trail = worldTrailFor("puzzles", reloaded.profiles[0]);
    expect(trail.next).toMatchObject({ id: "masters-21", status: "current", optional: true, resume: true });
    expect(trail.completed).toBe(0);
    expect(trail.nextWorld).toBeUndefined();
    expect(trail.nearby).toContain(trail.next);
  });

  it("renders all published world choices with an illustrated trail, named next action and non-color statuses", () => {
    const state = play(explorer(), "endgame-friend");
    const noop = () => {};
    for (const world of worldDefinitions) {
      const html = renderToStaticMarkup(createElement(WorldTrail, {
        worldId: world.id, profile: state.profiles[0], onWorld: noop, onStart: noop,
        onBeginnerJourney: noop, onVision: noop, onNotation: noop,
      }));
      expect(html.match(/<option /g)).toHaveLength(15);
      expect(html).toContain(`<option value="${world.id}" selected="">`);
      expect(html).toContain("Nearby world trail stops");
      expect(html).toContain('viewBox="0 0 600 220"');
      expect(html).toContain("Next:");
      expect(html).toContain('aria-current="step"');
      expect(html).toContain("Upcoming");
      if (world.id === "endgame") {
        expect(html).toContain("Next: A new neighbor");
        expect(html).toContain("Completed");
      }
    }
  });

  it("shows finish and replay after the final world's warm-ups without requiring stretch puzzles", () => {
    const profile = explorer().profiles[0];
    const fresh = worldTrailFor("puzzles", profile);
    for (const stop of fresh.stops.filter(stop => !stop.optional)) profile.completed[stop.id] = "independent";
    const trail = worldTrailFor("puzzles", profile);
    expect(trail).toMatchObject({ completed: fresh.total, next: undefined, nextWorld: undefined });
    expect(trail.stops.some(stop => stop.optional && stop.status === "upcoming")).toBe(true);
    const noop = () => {};
    const html = renderToStaticMarkup(createElement(WorldTrail, {
      worldId: "puzzles", profile, onWorld: noop, onStart: noop,
      onBeginnerJourney: noop, onVision: noop, onNotation: noop,
    }));
    expect(html).toContain("Finish and return to Journey map");
    expect(html).toContain(`Revisit ${trail.stops[0].title}`);
    expect(html).not.toContain("Next world:");
  });

  it("keeps finish and replay available while a completed trail has a resumable stretch", () => {
    const state = play(explorer(), "masters-21", { outcome: "progress", mastersMove: "a1a8" });
    const profile = state.profiles[0];
    const { stops } = worldTrailFor("puzzles", profile);
    for (const stop of stops.filter(stop => !stop.optional)) profile.completed[stop.id] = "independent";
    const noop = () => {};
    const html = renderToStaticMarkup(createElement(WorldTrail, {
      worldId: "puzzles", profile, onWorld: noop, onStart: noop,
      onBeginnerJourney: noop, onVision: noop, onNotation: noop,
    }));
    expect(html).toContain("Trail complete.");
    expect(html).toContain("Resume: Twin beacons");
    expect(html).toContain(`Revisit ${stops[0].title}`);
    expect(html).toContain("Finish and return to Journey map");
  });
});
