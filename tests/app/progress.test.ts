import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { addProfile, finish, load, save } from "../../src/game";

it("restores isolated progress and never double-records a replay or a late event on another profile", async () => {
  const first = addProfile(await load(), "  Scout  ", "owl");
  const firstId = first.activeId!;
  const second = addProfile(first, "", "fox");
  const completed = finish(second, firstId, "knight-01", "hinted");
  expect(finish(completed, firstId, "knight-01", "independent")).toBe(completed);
  await save(completed);
  const restored = await load();
  expect(restored.activeId).toBe(second.activeId);
  expect(restored.profiles.map(({ name, completed }) => [name, completed])).toEqual([
    ["Scout", { "knight-01": "hinted" }],
    ["Explorer 2", {}],
  ]);
  await expect(save({ ...restored, activeId: "unknown" })).rejects.toThrow("Invalid profile references");
  expect(await load()).toEqual(restored);
});
