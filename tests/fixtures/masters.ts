import type { RecordInput } from "../../src/learning";

// Complete first-move sets enumerated separately with Python chess 1.11.2.
export const keys = new Map([
  ["masters-01", "a1a8 e1e8"], ["masters-02", "d4a1 d4b2 d4c3 d4e3 d4e5"],
  ["masters-03", "d4f6"], ["masters-04", "c6e5"], ["masters-05", "e2g2"],
  ["masters-06", "a6a5 a6a7 a6a8 a6b6 a6c6 a6d6 a6f6 a6g6 a6h6"],
  ["masters-07", "d5e3"], ["masters-08", "a1c1 a1e1"], ["masters-09", "e4e1"],
  ["masters-10", "e5d3 e5d7 e5f3 e5g4"], ["masters-11", "c1c5"], ["masters-12", "c3e4"],
  ["masters-13", "d1d8"], ["masters-14", "b5a4 b5a5 b5a6 b5b2 b5b4 b5b6 b5c5 b5c6 b5d7 b5e8 b5f5 b5h5"],
  ["masters-15", "e4f3"], ["masters-16", "h8d8"], ["masters-17", "h3h1"],
  ["masters-18", "c4b3 c4b5 c4d3 c4d5 c4e2 c4f1"], ["masters-19", "d5f3"], ["masters-20", "f6d5"],
  ["masters-21", "a1a8"], ["masters-22", "f5e7 f5h6"], ["masters-23", "d5c7"],
  ["masters-24", "a1d1 f1d1"], ["masters-25", "c3b3 c3c2 g7b7 g7g2"],
  ["masters-26", "e4a4 e4e1 e4e2 e4e3 e4f4 e4g4 e4h4"], ["masters-27", "a8e8"],
  ["masters-28", "c3e4 f3e5"], ["masters-29", "c2c7 c2g2 c2g6 f6f7 f6g6"], ["masters-30", "c3d5"],
]);

const finishes = new Map([
  ["masters-21", "e1e8"], ["masters-23", "c7b5"], ["masters-25", "g7g1"],
  ["masters-27", "e8e1"], ["masters-29", "c7g7"],
]);

export function catalogAttempts(input: RecordInput): RecordInput[] {
  const first = keys.get(input.activityId)?.split(" ")[0];
  if (!first) return [input];
  const finish = finishes.get(input.activityId);
  return finish ? [
    { ...input, id: `${input.id}-first`, outcome: "progress", mastersMove: first },
    { ...input, mastersMove: finish },
  ] : [{ ...input, mastersMove: first }];
}
