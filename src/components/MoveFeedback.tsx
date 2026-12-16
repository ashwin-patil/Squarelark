import { skillName } from "../engine";
import type { LessonAwards, MoveResult } from "../moveFeedback";
import { Icon, PieceArt } from "./FieldGuide";
import styles from "./MoveFeedback.module.css";

export function MoveFeedback({ result, awards }: { result: MoveResult; awards: LessonAwards | null }) {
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
      <p id="move-result-description">{text}</p>
    </div>
    {awards && (awards.knightKeepsake || awards.badgeIds.length > 0) && <ul className={styles.awards} data-testid="new-lesson-awards" aria-label="New keepsakes">
      {awards.knightKeepsake && <li><Icon name="trophy" size={18} /> First knight trophy and golden castle pennant</li>}
      {awards.badgeIds.map(id => <li key={id}><Icon name="flag" size={18} /> New badge: {skillName(id)}</li>)}
    </ul>}
  </>;
}
