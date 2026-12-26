import { DEFAULT_POSITION, type Chess, type Color, type Move, type Square } from "chess.js";
import { legalPosition } from "./legalPosition";

export type MoveKey = `${Square}${Square}`;
type CardCopy = { id: `opening-${string}`; title: string; prompt: string; hint: string; takeaway: string };
export type SetupCard = CardCopy & (
  | { kind: "setup"; task: "corner" | "queen"; squares: readonly Square[]; answer: Square }
  | { kind: "setup"; task: "first"; answer: Color }
);
export type OpeningTurn = {
  choices: readonly { move: MoveKey; purpose: string }[];
  reply?: MoveKey;
};
export type MoveCard = CardCopy & {
  side: Color; history: readonly MoveKey[]; turns: readonly OpeningTurn[];
  introReply?: MoveKey; marks?: readonly Square[]; threat?: Square;
} & (
  | { kind: "copy" }
  | { kind: "plan"; topic: "principles" }
  | { kind: "plan"; topic: "look-again"; goal: "adapt-to-reply" | "mate-defense" }
);
export type OpeningCard = SetupCard | MoveCard;
export const openingTopicNames = {
  setup: "Set up the army", principles: "Try a plan", copy: "Copy a short example", "look-again": "Look again",
};
export const openingTopic = (card: OpeningCard): keyof typeof openingTopicNames => card.kind === "plan" ? card.topic : card.kind;
export const openingRecallTopic = (card: OpeningCard) =>
  card.kind === "plan" ? card.topic === "look-again" ? card.goal : card.topic : card.kind === "copy" ? "principles" : "setup";

const choice = (move: MoveKey, purpose: string) => ({ move, purpose });
const turn = (move: MoveKey, purpose: string, reply?: MoveKey): OpeningTurn => ({ choices: [choice(move, purpose)], reply });
const openGame = ["e2e4", "e7e5", "g1f3", "b8c6"] as const;
const beforeWhiteCastle = [...openGame, "f1c4", "g8f6"] as const;
const beforeBlackCastle = [...beforeWhiteCastle, "e1g1", "f8c5", "d2d3"] as const;

export const openingAcademy: readonly OpeningCard[] = [
  {
    id: "opening-light-corner", kind: "setup", task: "corner", title: "Light on the right",
    prompt: "Tap the light corner on your right.", hint: "Look at the two corners closest to you.",
    squares: ["a1", "h1"], answer: "h1", takeaway: "A light square goes at each player's right-hand corner.",
  },
  {
    id: "opening-queen-home", kind: "setup", task: "queen", title: "Queen on her color",
    prompt: "Tap one of the two empty home squares for the white queen.", hint: "The queen wears white. Look for the light square.",
    squares: ["d1", "e1"], answer: "d1", takeaway: "The white queen starts on light. The black queen starts on dark.",
  },
  {
    id: "opening-first", kind: "setup", task: "first", title: "Who moves first?",
    prompt: "Tap the team that starts the game.", hint: "The light pieces move first.",
    answer: "w", takeaway: "White starts. Then the teams take turns.",
  },
  {
    id: "opening-white-center", kind: "plan", topic: "principles", side: "w", title: "Claim the middle", history: [],
    prompt: "Send a pawn into the four-square middle.", hint: "Try a pawn in front of the king or queen.",
    marks: ["d4", "e4", "d5", "e5"], takeaway: "Middle pawns give your army room.",
    turns: [{ choices: [choice("e2e4", "The king's pawn takes a middle square."), choice("d2d4", "The queen's pawn takes a middle square.")] }],
  },
  {
    id: "opening-black-center", kind: "plan", topic: "principles", side: "b", title: "Black wants the middle too", history: ["d2d4"],
    prompt: "Use a black pawn to take or attack the middle.", hint: "Look at the pawns near the center of your row.",
    marks: ["d4", "e4", "d5", "e5"], takeaway: "Both teams can fight for the middle.",
    turns: [{ choices: [choice("d7d5", "This pawn takes space across from White."), choice("c7c5", "This pawn steps up to challenge White's middle pawn.")] }],
  },
  {
    id: "opening-knight", kind: "plan", topic: "principles", side: "w", title: "Wake a knight", history: ["e2e4", "e7e5"],
    prompt: "Jump a knight out so it can reach the middle.", hint: "Jump inward, not toward the board's edge.",
    takeaway: "A knight can jump over its own team to get to work.",
    turns: [{ choices: [choice("g1f3", "This knight can reach two middle squares."), choice("b1c3", "This knight can reach two middle squares.")] }],
  },
  {
    id: "opening-bishop", kind: "plan", topic: "principles", side: "w", title: "Send out a bishop", history: openGame,
    prompt: "Slide the light-square bishop out where it can see far.", hint: "Follow the open slant past the king's old pawn square.",
    takeaway: "Move a pawn and a bishop can see down a long slant.",
    turns: [{ choices: [choice("f1c4", "This bishop looks past the middle toward Black's pawns."), choice("f1b5", "This bishop looks at the knight that guards a middle pawn.")] }],
  },
  {
    id: "opening-open-line", kind: "plan", topic: "principles", side: "w", title: "Open a bishop's door", history: [],
    prompt: "Move the pawn in front of the queen to open a path for a bishop.",
    hint: "A pawn can step once or twice from its home square.", takeaway: "One pawn move can give a bishop a place to go.",
    turns: [{ choices: [choice("d2d3", "The pawn opens a slant for the dark-square bishop."), choice("d2d4", "The pawn opens the bishop's slant and takes space in the middle.")] }],
  },
  {
    id: "opening-white-castle", kind: "plan", topic: "principles", side: "w", title: "Tuck White's king away", history: beforeWhiteCastle,
    prompt: "Castle toward the rook beside your king.", hint: "Tap the king, then two squares toward that rook.",
    takeaway: "Castling moves king and rook in one turn, if the path is clear and safe.",
    turns: [turn("e1g1", "The king tucks behind its pawns and the rook comes closer to the middle.")],
  },
  {
    id: "opening-black-castle", kind: "plan", topic: "principles", side: "b", title: "Tuck Black's king away", history: beforeBlackCastle,
    prompt: "White has castled. Find Black's safe castle.", hint: "Look for the clear gap between the king and a rook.",
    takeaway: "Black has the same castling rules as White.",
    turns: [turn("e8g8", "Black's king gets shelter and its rook joins the team.")],
  },
  {
    id: "opening-rooks", kind: "plan", topic: "principles", side: "w", title: "Let the rooks see each other",
    history: [...beforeBlackCastle, "e8g8", "b1c3", "d7d6", "c1e3", "c8e6"],
    prompt: "Move the last piece between the rooks, keeping it close to friends.",
    hint: "The queen can step off the rooks' row.", takeaway: "Rooks on the same clear row can guard each other.",
    turns: [{ choices: [choice("d1d2", "The queen leaves a clear row between the rooks."), choice("d1e2", "The queen makes room for the rooks and stays near friends.")] }],
  },
  {
    id: "opening-fresh-piece", kind: "plan", topic: "principles", side: "b", title: "Give another piece a turn", history: [...openGame, "d2d3"],
    prompt: "Your first knight is out. Bring out another piece.", hint: "Look at the knight and bishop still next to the king.",
    takeaway: "Moving the same piece again can wait unless it has an important job.",
    turns: [{ choices: [choice("g8f6", "A fresh knight joins the fight for the middle."), choice("f8c5", "A fresh bishop takes an open slant.")] }],
  },
  {
    id: "opening-queen-wait", kind: "plan", topic: "principles", side: "w", title: "Let the queen wait", history: ["d2d4", "d7d5"],
    prompt: "Develop a smaller piece before sending your queen out.", hint: "Try a knight jump or an open bishop slant.",
    takeaway: "A chased queen may have to move again while the other team brings pieces out.",
    turns: [{ choices: [choice("g1f3", "The knight joins the middle fight while the queen stays home."), choice("c1f4", "The bishop takes an open slant without sending the queen out.")] }],
  },
  {
    id: "opening-italian", kind: "copy", side: "w", title: "Copy the Italian start", history: [],
    prompt: "Follow each arrow to copy this short example.", hint: "Tap the piece at the tail of the arrow, then its tip.",
    takeaway: "This example takes the middle, brings out a knight, then opens a bishop's view.",
    turns: [
      turn("e2e4", "White takes room in the middle.", "e7e5"),
      turn("g1f3", "The knight comes out and looks at Black's pawn.", "b8c6"),
      turn("f1c4", "The bishop finds an open slant."),
    ],
  },
  {
    id: "opening-queens-pawn", kind: "copy", side: "w", title: "Copy the Queen's Pawn start", history: [],
    prompt: "Follow each arrow to copy this short example.", hint: "Start with the pawn in front of the queen.",
    takeaway: "The queen's pawn is another way to start a fight for the middle.",
    turns: [turn("d2d4", "The queen's pawn takes a middle square.", "d7d5"), turn("g1f3", "The knight comes out to help the middle.", "g8f6")],
  },
  {
    id: "opening-scotch", kind: "copy", side: "w", title: "Copy the Scotch start", history: [],
    prompt: "Follow each arrow to copy this short example.", hint: "After the knight comes out, watch the other middle pawn.",
    takeaway: "The second pawn challenges Black's pawn instead of copying the Italian bishop move.",
    turns: [
      turn("e2e4", "White takes room in the middle.", "e7e5"),
      turn("g1f3", "A knight comes out to look at the middle.", "b8c6"),
      turn("d2d4", "The queen's pawn challenges Black's middle pawn."),
    ],
  },
  {
    id: "opening-different-reply", kind: "plan", topic: "look-again", goal: "adapt-to-reply", side: "w", title: "Black picks a different pawn",
    history: ["e2e4"], introReply: "c7c5",
    prompt: "That wasn't the Italian reply! Choose a useful move for this board.",
    hint: "Look for a knight that can jump toward the middle.",
    takeaway: "A different reply is a chance to look again and make your own plan.",
    turns: [{ choices: [choice("g1f3", "The knight comes out and can help the middle."), choice("b1c3", "The knight comes out and helps guard your pawn.")] }],
  },
  {
    id: "opening-scholar", kind: "plan", topic: "look-again", goal: "mate-defense", side: "b", title: "Stop the queen and bishop",
    history: ["e2e4", "e7e5", "d1h5", "b8c6", "f1c4"],
    prompt: "Two white pieces aim at your pawn. Guard it or block one attack.",
    hint: "Block an attack, or move a piece to guard the pawn.",
    marks: ["h5", "c4", "f7"], threat: "f7",
    takeaway: "Check what the other team threatens before you follow a plan.",
    turns: [{ choices: [
      choice("g7g6", "Your pawn blocks the queen's path to the threatened pawn."),
      choice("d8e7", "Your queen guards the threatened pawn."),
      choice("d8f6", "Your queen guards the threatened pawn."),
      choice("g8h6", "Your knight guards the threatened pawn."),
      choice("d7d5", "Your pawn blocks the bishop, so your king can take back if the queen grabs the pawn."),
    ] }],
  },
];

// V1 only varies one preparation or reply, never the lesson's offered plans.
const preparations: Partial<Record<OpeningCard["id"], [number, MoveKey[]]>> = {
  "opening-knight": [1, ["c7c5", "e7e6", "c7c6", "d7d6", "d7d5", "g7g6", "g8f6"]],
  "opening-bishop": [2, ["b1c3", "g1h3"]],
  "opening-white-castle": [4, ["f1b5", "f1d3", "f1e2"]],
  "opening-black-castle": [7, ["f8b4", "f8d6", "f8e7"]],
  "opening-rooks": [12, ["c1g5", "c1f4"]],
  "opening-fresh-piece": [4, ["f1c4", "b1c3", "d2d4"]],
  "opening-queen-wait": [1, ["g8f6", "d7d6", "e7e6", "c7c6", "c7c5", "g7g6", "f7f5"]],
  "opening-different-reply": [1, ["e7e6", "c7c6", "d7d6", "d7d5", "g7g6", "b7b6", "a7a6"]],
  "opening-scholar": [3, ["b8a6", "a7a6"]],
};

export function openingHistories(card: OpeningCard) {
  const change = preparations[card.id];
  if (card.kind !== "plan" || !change) return;
  const [index, alternatives] = change;
  const history = card.introReply ? [...card.history, card.introReply] : card.history;
  return alternatives.map(move => history.with(index, move));
}

export function openingCardFor(id: string, history?: readonly MoveKey[]) {
  const card = openingAcademy.find(entry => entry.id === id);
  if (!card) throw new Error(`Unknown opening activity: ${id}`);
  if (history) {
    const moves = openingHistories(card)?.find(line => line.length === history.length && line.every((move, i) => move === history[i]));
    if (card.kind !== "plan" || !moves) throw new Error(`Unsupported opening history: ${id}`);
    const variant = card.introReply ? { ...card, history: moves.slice(0, -1), introReply: moves.at(-1) } : { ...card, history: moves };
    validateOpeningAcademy([variant]);
    return variant;
  }
  return card;
}

export const academyMoves = (game: Chess) => game.moves({ verbose: true });
const moveKey = ({ from, to }: Move) => `${from}${to}`;

export function playAcademyMove(game: Chess, key: MoveKey) {
  const move = academyMoves(game).find(candidate => moveKey(candidate) === key && !candidate.promotion);
  if (!move) throw new Error(`Illegal opening move ${key} after ${game.history().join(" ") || "setup"}.`);
  return game.move(move);
}

export function academyGame(history: readonly MoveKey[]) {
  const game = legalPosition(DEFAULT_POSITION);
  for (const move of history) playAcademyMove(game, move);
  return game;
}

export function evaluateOpeningMove(card: MoveCard, step: number, game: Chess, key: string) {
  const move = game.turn() === card.side && academyMoves(game).find(candidate => moveKey(candidate) === key && !candidate.promotion);
  if (!move) return { outcome: "illegal" as const };
  game.move(move);
  const allowsMate = academyMoves(game).some(reply => reply.san.endsWith("#"));
  game.undo();
  if (allowsMate) return { outcome: "danger" as const };
  const answer = card.turns[step]?.choices.find(candidate => candidate.move === key);
  return answer ? { outcome: "accepted" as const, answer } : { outcome: "try-again" as const };
}

export function validateOpeningAcademy(cards: readonly OpeningCard[]) {
  const ids = new Set<string>();
  let continuations = 0;
  for (const card of cards) {
    if (ids.has(card.id)) throw new Error(`Duplicate opening activity: ${card.id}`);
    ids.add(card.id);
    if (card.kind === "setup") {
      if (card.task !== "first" && !card.squares.includes(card.answer)) throw new Error(`Missing setup answer: ${card.id}`);
      continue;
    }
    const game = academyGame(card.history);
    if (card.introReply) {
      if (game.turn() === card.side) throw new Error(`Expected an opponent reply: ${card.id}`);
      playAcademyMove(game, card.introReply);
    }
    if (!card.turns.length || (card.kind === "plan" && card.turns.length !== 1)) throw new Error(`Invalid opening turns: ${card.id}`);
    function replay(step: number) {
      if (card.kind === "setup") throw new Error("Cannot replay a setup question.");
      const { choices, reply } = card.turns[step];
      if (!choices.length || new Set(choices.map(answer => answer.move)).size !== choices.length ||
        (card.kind === "copy" && choices.length !== 1) || (!reply && step + 1 < card.turns.length)) {
        throw new Error(`Invalid opening choices or reply: ${card.id} turn ${step + 1}`);
      }
      for (const { move } of choices) {
        const result = evaluateOpeningMove(card, step, game, move);
        if (result.outcome !== "accepted") throw new Error(`${card.id}: ${result.outcome === "danger" ? "allows mate" : "illegal continuation"} ${move}`);
        playAcademyMove(game, move);
        continuations++;
        if (reply) {
          playAcademyMove(game, reply);
          continuations++;
        }
        if (step + 1 < card.turns.length) replay(step + 1);
        if (reply) game.undo();
        game.undo();
      }
    }
    replay(0);
  }
  return continuations;
}
