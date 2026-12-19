import type { Match, Turn } from "./fullChess";
import { selectMove } from "./localOpponent";

type Request = { turn: Turn } & Pick<Match, "moves" | "level">;

self.onmessage = ({ data: { turn, moves, level } }: MessageEvent<Request>) => {
  self.postMessage({ ...turn, code: selectMove(moves, level) });
};
self.postMessage("ready");
