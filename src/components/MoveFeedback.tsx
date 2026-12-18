import { skillName } from "../engine";
import type { MoveResult } from "../moveFeedback";
import type { LessonRewards } from "../rewardProgress";
import { Icon, PieceArt } from "./FieldGuide";
import styles from "./MoveFeedback.module.css";

export function lessonAwardLabels(awards: LessonRewards | null) {
  return [
    ...(awards?.knightKeepsake ? [{ id: "knight-keepsake", icon: "trophy" as const, label: "First knight trophy and golden castle pennant" }] : []),
    ...(awards?.badgeIds.map(id => ({ id: `badge-${id}`, icon: "flag" as const, label: `New badge: ${skillName(id)}` })) ?? []),
  ];
}

export function rewardUpdateLabels(awards: LessonRewards | null) {
  return [
    ...(awards?.stars ? [{ id: "stars", icon: "spark" as const, label: `+${awards.stars} Lark Stars` }] : []),
    ...(awards?.bonuses.map(({ reason, points }) => ({ id: reason, icon: "spark" as const,
      label: `Includes ${points} ${reason === "daily-set" ? "Daily Puzzles" : "recall"} bonus stars` })) ?? []),
    ...(awards?.newRank ? [{ id: "rank", icon: "spark" as const, label: `New Lark Star rank: ${awards.newRank}` }] : []),
    ...(awards?.newTower ? [{ id: "tower", icon: "castle" as const, label: `New castle tower: ${awards.newTower}` }] : []),
    ...(awards?.world ? [{ id: "world", icon: "flag" as const, label: `${awards.world.name}: ${awards.world.explored} of ${awards.world.total} activities explored` }] : []),
    ...(awards?.bestStreak ? [{ id: "best", icon: "leaf" as const, label: `Personal best: ${awards.bestStreak} ${awards.bestStreak === 1 ? "day" : "days"} in a row` }] : []),
    ...(awards?.prize ? [{ id: "sticker", icon: "spark" as const, label: "New daily sticker" }] : []),
  ];
}

export function RewardUpdates({ awards }: { awards: LessonRewards | null }) {
  const updates = rewardUpdateLabels(awards);
  return updates.length ? <div role="status"><ul className={styles.awards} aria-label="New explorer rewards">
    {updates.map(({ id, icon, label }) => <li key={id}><Icon name={icon} size={18} /> {label}</li>)}
  </ul></div> : null;
}

type AwardLabels = ReturnType<typeof lessonAwardLabels>;
const resultDescriptionId = "move-result-description";
const awardDescriptionId = (id: string) => `move-result-${id}`;

export function moveResultDescription(awards: AwardLabels) {
  return [resultDescriptionId, ...awards.map(({ id }) => awardDescriptionId(id))].join(" ");
}

export function narrateMoveResult(result: Pick<MoveResult, "text">, awards: LessonRewards | null) {
  return [result.text, ...[...lessonAwardLabels(awards), ...rewardUpdateLabels(awards)].map(({ label }) => `${label}.`)].join(" ");
}

export function MoveFeedback({ result, awards }: { result: MoveResult; awards: AwardLabels }) {
  const { art, text } = result;
  return <>
    <div className={styles.result} data-testid="move-result">
      {art === "piece" ? <span className={styles.piece} aria-hidden="true"><PieceArt piece={result.piece} /></span>
        : <svg className={styles.art} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
          <circle cx="32" cy="33" r="26" fill="#ffedb9" />
          {art === "basket" ? <>
            <path d="M22 37V27a10 10 0 0 1 20 0v10" fill="none" stroke="#674427" strokeWidth="3" />
            <path d="m31 18 2 5 5 1-4 4 1 5-4-3-5 3 1-5-4-4 6-1z" fill="#c46d26" />
            <path d="M14 34h36l-6 15H20z" fill="#d78a3c" stroke="#674427" strokeWidth="2" strokeLinejoin="round" />
            <path d="M25 38v7m7-7v7m7-7v7" stroke="#674427" strokeWidth="2" strokeLinecap="round" />
          </> : art === "ribbon" ? <>
            <path d="M15 43h16V26h17" fill="none" stroke="#39705a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="15" cy="43" r="5" fill="#39705a" />
            <path d="m48 16 3 6 6 1-5 4 1 6-5-3-6 3 1-6-4-4 6-1z" fill="#c46d26" />
          </> : <>
            <path d="m23 24 9-10 9 10zM23 45h18v5H23z" fill="#39705a" />
            <path d="M23 24h18v21H23z" fill="#ffd264" stroke="#39705a" strokeWidth="3" />
            <path d="M32 29v11m-5-5h10M15 29l-4-3m38 3 4-3M15 41l-4 3m38-3 4 3" stroke="#9e5524" strokeWidth="2" strokeLinecap="round" />
          </>}
        </svg>}
      <p id={resultDescriptionId}>{text}</p>
    </div>
    {awards.length > 0 && <ul className={styles.awards} data-testid="new-lesson-awards" aria-label="New keepsakes">
      {awards.map(({ id, icon, label }) => <li key={id} id={awardDescriptionId(id)}><Icon name={icon} size={18} /> {label}</li>)}
    </ul>}
  </>;
}
