import { useEffect, useRef, useState } from "react";
import type { celebrationsFor } from "../celebrations";
import { Icon } from "./FieldGuide";
import styles from "./Rewards.module.css";

type Prize = ReturnType<typeof celebrationsFor>["dailyPrizes"][number];
const names: Record<Prize["cosmeticId"], string> = {
  "frog-hat": "Frog hat", "knight-glasses": "Silly knight glasses", "castle-flag": "Castle flag",
};

function StickerArt({ cosmetic, unwrapping }: { cosmetic: Prize["cosmeticId"]; unwrapping: boolean }) {
  return <svg className={`${styles.sticker}${unwrapping ? ` ${styles.stickerUnwrap}` : ""}`} viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="30" fill="#ffefb6" />
    {cosmetic === "frog-hat" ? <>
      <path d="M12 43c0-11 5-17 10-19a7 7 0 1 1 12-4l4 1a7 7 0 1 1 9 10c3 3 5 7 5 12Z" fill="#9ad08c" stroke="#326347" strokeWidth="2" />
      <path d="M11 43h42v6H11z" fill="#4a9369" stroke="#326347" strokeWidth="2" /><circle cx="25" cy="23" r="2" fill="#234932" /><circle cx="44" cy="25" r="2" fill="#234932" />
    </> : cosmetic === "knight-glasses" ? <>
      <path d="M12 26h17v11a8 8 0 0 1-17 0zm23 0h17v11a8 8 0 0 1-17 0zm-6 5q3-5 6 0" fill="#c8e3f2" stroke="#554372" strokeWidth="4" />
      <path d="M16 33l7-4m17 5 7-5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </> : <>
      <path d="M19 50V14" stroke="#523d34" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 15c11-4 18 2 32-1l-9 10 9 9c-14 3-21-3-32 1Z" fill="#d77a57" stroke="#813e32" strokeWidth="2" />
      <path d="m32 18 2 4 5 1-4 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#fff1bc" />
    </>}
  </svg>;
}

export function DailySticker({ prize, viewed = false, compact = false, waitingToSave = false, onViewed }: {
  prize: Prize; viewed?: boolean; compact?: boolean; waitingToSave?: boolean; onViewed: () => Promise<boolean>;
}) {
  const [opened, setOpened] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const heading = useRef<HTMLParagraphElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  const restoreCloseFocus = useRef(false);
  useEffect(() => {
    if ((opened || viewed) && moveFocus.current) {
      moveFocus.current = false;
      heading.current?.focus();
    }
  }, [opened, viewed, dismissed]);
  useEffect(() => {
    if (!saveFailed || saving || waitingToSave || !restoreCloseFocus.current) return;
    restoreCloseFocus.current = false;
    if (document.activeElement === document.body) closeButton.current?.focus();
  }, [saveFailed, saving, waitingToSave]);

  function reveal() {
    moveFocus.current = true;
    setOpened(true);
  }

  if (!opened && !viewed && compact) return <button className={styles.stickerReveal} type="button"
    aria-label="Reveal daily sticker" onClick={reveal}>
    <span className={styles.stickerSeal}><Icon name="spark" size={19} /></span>
    <span>New daily sticker <strong>Reveal</strong></span>
  </button>;
  if (!opened && !viewed) return <div className={styles.stickerCard}>
    <p>Daily sticker · <time dateTime={prize.localDate}>{prize.localDate}</time></p>
    <button className="secondary" type="button" onClick={reveal}
      aria-label={`Open sticker earned ${prize.localDate}`}>Open sticker</button>
  </div>;
  return <div className={styles.stickerCard}>
    <StickerArt cosmetic={prize.cosmeticId} unwrapping={compact && !dismissed} />
    <div><p tabIndex={-1} ref={heading}><strong>{names[prize.cosmeticId]}</strong> · <time dateTime={prize.localDate}>{prize.localDate}</time></p>
      {viewed || dismissed ? <small>In your sticker book</small>
        : <><p className="play-note">You can leave anytime. Your sticker will be here.</p>
          {saveFailed && <p role="status">Could not mark this sticker viewed. Try closing it again, or leave it in your sticker book.</p>}
          <button ref={closeButton} type="button" className="secondary" disabled={saving || waitingToSave} onClick={async event => {
            const hadFocus = document.activeElement === event.currentTarget;
            setSaving(true);
            setSaveFailed(false);
            try {
              if (await onViewed()) { moveFocus.current = true; setDismissed(true); }
              else {
                restoreCloseFocus.current = hadFocus;
                setSaveFailed(true);
              }
            } finally { setSaving(false); }
          }}>Close sticker</button></>}
    </div>
  </div>;
}
