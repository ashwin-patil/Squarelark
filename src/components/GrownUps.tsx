import { useRef, useState, type FormEvent } from "react";
import { kinds, type Kind } from "../engine";
import {
  BACKUP_MAX_BYTES, deleteProfile, exportBackup, importBackup, introduce, loadLearning, renameProfile, resetProfile, updateProfile,
  type Learner, type LearningState,
} from "../learning";
import { Avatar, Icon, titleCase } from "./FieldGuide";
import { kindNames, PageTitle } from "./ExplorerPages";
import CaregiverSkills from "./CaregiverSkills";
import VoiceSettings from "./VoiceSettings";
import type { caregiverProgress } from "../caregiverProgress";

type Props = {
  profile?: Learner;
  state: LearningState;
  temporary: boolean;
  onStore: (change: (s: LearningState) => LearningState, options?: { replaceProfiles: boolean }) => Promise<boolean>;
  onProfiles: () => void;
  onJournal: () => void;
  onSkillEvidence: (eventId: string) => void;
  onSkillPractice: (conceptId?: string) => void;
  clock?: Parameters<typeof caregiverProgress>[1];
  onCastle: () => void;
  onReplaced: () => void;
};
type Confirmation = { kind: "reset" | "delete"; revision: number } | { kind: "restore"; backup: LearningState; revision: number };

export default function GrownUps({ profile: p, state, temporary, onStore, onProfiles, onJournal,
  onSkillEvidence, onSkillPractice, clock, onCastle, onReplaced }: Props) {
  const [unlocked, setUnlocked] = useState(false);
  const [answer, setAnswer] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState(p?.name ?? "");
  const [avatar, setAvatar] = useState<Learner["avatar"]>(p?.avatar ?? "owl");
  const [skips, setSkips] = useState<Kind[]>([]);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [reading, setReading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const revision = state.revision;
  const fileVersion = useRef(0);
  const panel = useRef<HTMLHeadingElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  function gate(e: FormEvent) {
    e.preventDefault();
    if (answer.trim() !== "7") { setError("Not quite. Add three and four to open the grown-up area."); return; }
    setError(""); setUnlocked(true); requestAnimationFrame(() => panel.current?.focus());
  }
  async function save(change: (s: LearningState) => LearningState, message: string) {
    setError(""); setNotice("");
    if (await onStore(change)) setNotice(message);
  }
  function prepare(c: Confirmation) {
    setError(""); setNotice(""); setConfirm(c);
    requestAnimationFrame(() => confirmation.current?.focus());
  }
  async function download(temporaryPlay = false) {
    setError(""); setNotice(""); setDownloading(true);
    try {
      const backup = exportBackup(temporaryPlay ? state : await loadLearning());
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([backup], { type: "application/json" }));
      link.href = url; link.download = temporaryPlay ? "squarelark-temporary-explorers.json" : "squarelark-explorers.json";
      document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(temporaryPlay ? "Temporary-play backup download requested. It contains only this tab's unsaved explorers. Keep it somewhere private."
        : "Backup download requested. Keep it somewhere private.");
    } catch (error) {
      setError(`The backup could not be prepared. ${error instanceof Error ? error.message : "Could not read or export these explorers."} Your explorers have not changed.`);
    } finally { setDownloading(false); }
  }
  async function readBackup(file?: File) {
    const token = ++fileVersion.current;
    setConfirm(null); setNotice(""); setError(""); setReading(false);
    if (!file) return;
    if (file.size > BACKUP_MAX_BYTES) { setError("Choose a backup no larger than 10 MB. No explorers were changed."); return; }
    setReading(true);
    try {
      const text = await file.text();
      if (token !== fileVersion.current) return;
      const backup = importBackup(text, revision);
      prepare({ kind: "restore", revision, backup });
    } catch { if (token === fileVersion.current) setError("This file is not a valid Squarelark backup. Nothing was replaced."); }
    finally { if (token === fileVersion.current) setReading(false); }
  }
  async function confirmAction() {
    if (!confirm) return;
    const action = confirm;
    const ok = await onStore(current => {
      if (current.revision !== action.revision) throw new Error("The explorers changed. Cancel and review the action again.");
      if (action.kind === "restore") return action.backup;
      if (!p) throw new Error("Choose an explorer first.");
      return action.kind === "reset" ? resetProfile(current, p.id) : deleteProfile(current, p.id);
    }, { replaceProfiles: action.kind === "restore" });
    if (!ok) return;
    setConfirm(null); setSkips([]);
    if (action.kind === "restore" || action.kind === "delete") { onReplaced(); return; }
    setNotice(`${p?.name}’s learning progress was reset. Other explorers were not changed.`);
  }
  return <><PageTitle eyebrow="Behind the field guide" title="Grown-up area">
    {unlocked ? "Manage this device’s explorers and their learning records." : "A small step to keep little taps away from settings. This is not a password or a privacy lock."}
  </PageTitle>
    {!unlocked ? <form className="paper gate" onSubmit={gate}><p className="eyebrow"><Icon name="device" size={16} /> Grown-ups only</p>
      <label className="form-label" htmlFor="gate-answer">What is 3 plus 4?</label>
      <input id="gate-answer" autoComplete="off" inputMode="numeric" value={answer} onChange={e => setAnswer(e.target.value)} />
      <button className="primary" type="submit">Open grown-up settings</button></form> :
      <><section className="paper"><p className="eyebrow"><Icon name="book" size={16} /> Local explorers</p><h2 ref={panel} tabIndex={-1}>{p ? `Settings for ${p.name}` : "Choose or create an explorer"}</h2>
        <p className="lede">Anyone using this browser can switch explorers. Clearing its storage can erase all profiles.</p>
        <div className="actions-row"><button className="secondary" onClick={onProfiles}>Choose or create explorer</button>
          {p && <><button className="text-action" onClick={onJournal}>View learning history</button><button className="text-action" onClick={onCastle}>View badge evidence</button></>}</div>
      </section>
      <VoiceSettings />
      {p && clock && <CaregiverSkills profile={p} clock={clock} onEvidence={onSkillEvidence} onPractice={onSkillPractice} />}
      {p && <><div className="spread settings-spread"><section className="paper"><h2>Explorer details</h2>
        <form className="settings-form" onSubmit={e => { e.preventDefault(); void save(s => renameProfile(s, p.id, name, avatar), "Explorer details saved."); }}>
          <label htmlFor="edit-name">Nickname</label><input id="edit-name" value={name} onChange={e => setName(e.target.value)} maxLength={24} autoComplete="off" />
          <fieldset><legend>Trail buddy</legend><div className="avatars">{(["owl", "fox", "frog"] as const).map(a => <label key={a} className={`avatar-choice ${a === avatar ? "chosen" : ""}`}>
            <input type="radio" name="edit-buddy" value={a} checked={a === avatar} onChange={() => setAvatar(a)} /><Avatar animal={a} /> {titleCase(a)}<span className="avatar-check"><Icon name="check" size={11} /></span>
          </label>)}</div></fieldset><button type="submit" className="secondary">Save explorer details</button>
        </form>        </section><section className="field-note"><h2>Time to play</h2><p className="lede">Choose how many journey stops or daily-adventure activities make a short outing. You can stop at that point or deliberately continue.</p>
          <label className="form-label" htmlFor="outing-length">Daily adventure and journey length</label>
          <select id="outing-length" value={p.settings.sessionLength} onChange={e => {
            const length = e.target.value === "5" ? 5 : 4;
            void save(s => updateProfile(s, p.id, learner => ({ ...learner, settings: { ...learner.settings, sessionLength: length } })), "Adventure length saved.");
          }}><option value="4">4 activities</option><option value="5">5 activities</option></select>
          <p className="lede">Play is <strong>{p.settings.paused ? "paused" : "available"}</strong>. Pausing keeps the journal and castle open.</p>
          <button className="secondary" onClick={() => void save(s => updateProfile(s, p.id, learner => ({ ...learner, settings: { ...learner.settings, paused: !p.settings.paused } })), p.settings.paused ? "Play resumed." : "Play paused.")}>{p.settings.paused ? "Resume play" : "Pause play"}</button>
        </section></div>
        <section className="paper section-gap"><p className="eyebrow"><Icon name="trail" size={16} /> Familiar paths</p><h2>Skip familiar introductions</h2>
          <p className="lede">Mark topics this explorer already knows. This opens them for daily review and skips their introductions. It doesn’t award badges or completions.</p>
          <fieldset className="skip-topics"><legend className="visually-hidden">Familiar topics</legend>{kinds.filter(k => k !== "vision-lab" && k !== "defense" && k !== "endgame" && k !== "mixed" && k !== "strategy" && k !== "masters").map(k => <label key={k}>
            <input type="checkbox" checked={p.introduced.includes(k) || skips.includes(k)} disabled={p.introduced.includes(k)} onChange={e => setSkips(list => e.target.checked ? [...list, k] : list.filter(x => x !== k))} />
            {kindNames[k]}{p.introduced.includes(k) && <small>Introduced</small>}
          </label>)}</fieldset>
          <button className="secondary" disabled={!skips.some(k => !p.introduced.includes(k))} onClick={async () => {
            await save(s => introduce(s, p.id, skips), "Introductions updated. Mastery still needs independent evidence.");
          }}>Save familiar topics</button>
        </section></>}
      <section className="paper section-gap"><p className="eyebrow"><Icon name="device" size={16} /> All local profiles</p><h2>Backup and restore</h2>
        <p className="lede">Download backup reads the latest saved explorers on this device, including changes saved in other tabs. It contains every saved nickname, profile setting, badge, and learning history. Backups have a 10 MB limit. Store the file privately. Restoring replaces all explorers, not just the selected one.</p>
        {temporary && <p className="lede">Temporary play is separate from saved explorers. Download a temporary-play backup to rescue this tab&#39;s unsaved progress before reloading.</p>}
        <div className="actions-row"><button className="secondary" disabled={downloading} onClick={() => void download()}>Download backup</button>
          {temporary && <button className="secondary" disabled={downloading} onClick={() => void download(true)}>Download temporary-play backup</button>}<label className="file-pick">
          Select backup to restore<input type="file" accept=".json,application/json" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; void readBackup(file); }} /></label></div>
        {downloading && <p role="status">Preparing the backup…</p>}
        {reading && <p role="status">Checking the backup…</p>}
      </section>
      {p && <section className="paper section-gap"><h2>Reset or remove this explorer</h2><p className="lede">Other explorers are not affected. Download a backup first if you want to keep a copy.</p>
        <div className="actions-row"><button className="secondary" onClick={() => prepare({ kind: "reset", revision })}>Reset learning progress</button>
          <button className="secondary" onClick={() => prepare({ kind: "delete", revision })}>Delete explorer</button></div></section>}
      {confirm && <section className="confirmation section-gap" aria-labelledby="confirm-title"><p className="eyebrow">Please review</p>
        <h2 id="confirm-title" ref={confirmation} tabIndex={-1}>{confirm.kind === "restore" ? "Replace all explorers?" : `${confirm.kind === "reset" ? "Reset progress for" : "Delete"} ${p?.name}?`}</h2>
        <p>{confirm.kind === "restore" ? `Replace the ${state.profiles.length} explorer(s) on this device with ${confirm.backup.profiles.length} from the backup. Existing records will not be merged.` :
          confirm.kind === "reset" ? "Clears this explorer’s history, earned rewards, and adventure. Keeps the nickname, buddy, and play settings." : "Removes this explorer and all their learning records from this device."}</p>
        <div className="actions-row"><button className="secondary" onClick={() => setConfirm(null)}>Cancel</button><button className="primary" onClick={() => void confirmAction()}>
          {confirm.kind === "restore" ? "Confirm replace all" : confirm.kind === "reset" ? "Confirm reset" : "Confirm delete"}</button></div>
      </section>}</>}
    {notice && <p className="settings-notice" role="status">{notice}</p>}
    {error && <p className="storage-warning section-gap" role="alert">{error}</p>}
  </>;
}
