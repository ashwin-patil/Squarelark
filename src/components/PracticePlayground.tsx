"use client";

import { useEffect, useRef, useState } from "react";
import { pieceTeachingOrder, worldDefinitions } from "../engine";
import type { Learner } from "../learning";
import { currentPracticeTurn, planPractice, practiceSkills, type PracticeScope } from "../practice";
import { Icon } from "./FieldGuide";

type Props = {
  profile: Learner;
  clock: Parameters<typeof planPractice>[1];
  initialPick?: { conceptId?: string };
  onChoose: (activityIds: string[], exact?: boolean) => Promise<boolean>;
  onReplay: (setId: string) => Promise<boolean>;
  onResume: () => void;
  onAdventure: () => void;
};
type PickKind = "suggested" | PracticeScope["kind"];
const picks: PickKind[] = ["suggested", "world", "piece", "skill"];
const label = (name: string) => name[0].toUpperCase() + name.slice(1);
const worlds = worldDefinitions.map(({ id, name }) => ({ id, name }));
const pieces = pieceTeachingOrder.map(id => ({ id, name: label(id) }));

export default function PracticePlayground({ profile, clock, initialPick, onChoose, onReplay, onResume, onAdventure }: Props) {
  const [kind, setKind] = useState<PickKind>(initialPick?.conceptId ? "skill" : "suggested");
  const [choice, setChoice] = useState(initialPick?.conceptId ?? "");
  const [choosing, setChoosing] = useState(!!initialPick);
  const [replacement, setReplacement] = useState<string[]>();
  const checkpoint = profile.practice;
  const turn = currentPracticeTurn(checkpoint);
  const paused = profile.settings.paused;
  const heading = useRef<HTMLHeadingElement>(null);
  const view = checkpoint && !choosing ? `checkpoint:${checkpoint.id}` : replacement && turn ? "confirmation" : "picker";
  const previousView = useRef(view);
  useEffect(() => {
    if (previousView.current !== view) {
      previousView.current = view;
      heading.current?.focus();
    }
  }, [view]);
  if (checkpoint && !choosing) return <section className="paper" aria-labelledby="practice-playground">
    <h2 id="practice-playground" tabIndex={-1} ref={heading}>Practice Playground</h2>
    {!turn && <h3>Practice complete</h3>}
    <p>{checkpoint.replayCursor ?? checkpoint.completedEventIds.length} of {checkpoint.activityIds.length} {checkpoint.activityIds.length === 1 ? "activity" : "activities"} complete</p>
    {turn?.replay && <p>Replay for fun. Your rewards and practice history stay the same.</p>}
    {turn && <p>Keep going or take a break. Your Adventure stop stays the same.</p>}
    <div className="actions-row">
      {turn
        ? <><button className="primary" disabled={paused} onClick={onResume}>
          {turn.cursor ? "Resume practice" : "Start activity"} <Icon name="arrow" size={16} />
        </button><button className="secondary" disabled={paused} onClick={() => setChoosing(true)}>Choose a new set</button></>
        : <><button className="primary" disabled={paused} onClick={() => void (checkpoint.questions ? onReplay(checkpoint.id) : onChoose(checkpoint.activityIds, true))}>Replay this set</button>
          <button className="secondary" disabled={paused} onClick={() => setChoosing(true)}>Choose a new set</button></>}
      <button className="secondary" onClick={onAdventure}>Back to Adventure</button>
    </div>
  </section>;

  const options = kind === "world" ? worlds : kind === "piece" ? pieces : kind === "skill" ? practiceSkills : [];
  const id = choice || options[0]?.id;
  const world = kind === "world" && worlds.find(item => item.id === id);
  const piece = kind === "piece" && pieces.find(item => item.id === id);
  const skill = kind === "skill" && practiceSkills.find(item => item.id === id);
  const scope: PracticeScope | undefined = world ? { kind: "world", id: world.id } :
    piece ? { kind: "piece", id: piece.id } : skill ? { kind: "skill", id: skill.id } : undefined;
  const quick = planPractice(profile, clock, "quick", scope), big = planPractice(profile, clock, "big", scope);
  function keepCurrent() {
    setReplacement(undefined);
    setChoosing(false);
  }
  async function save(ids: string[]) {
    if (await onChoose(ids)) keepCurrent();
  }
  function choose(ids: string[]) {
    if (turn) setReplacement(ids);
    else void save(ids);
  }
  if (replacement && turn) return <section className="paper" aria-labelledby="practice-playground">
    <h2 id="practice-playground">Practice Playground</h2>
    <h3 tabIndex={-1} ref={heading}>Replace this unfinished set?</h3>
    <p>You’ll start a different set. Your practice history and help stay, but you won’t return to this set.</p>
    <div className="actions-row">
      <button className="primary" disabled={paused} onClick={() => void save(replacement)}>Replace saved set</button>
      <button className="secondary" onClick={keepCurrent}>Keep current set</button>
    </div>
  </section>;
  return <section className="paper" aria-labelledby="practice-playground">
    <h2 id="practice-playground" tabIndex={-1} ref={heading}>Practice Playground</h2>
    <p>{quick.suggestion.label} Stop whenever you like. Times are estimates, not timers.</p>
    <div className="actions-row practice-filters">
      <label>Practice by<select disabled={paused} value={kind} onChange={event => {
        const next = picks.find(pick => pick === event.target.value);
        if (next) { setKind(next); setChoice(""); }
      }}>
        <option value="suggested">Suggestion</option><option value="world">Favorite world</option>
        <option value="piece">Favorite piece</option><option value="skill">Favorite skill</option>
      </select></label>
      {kind !== "suggested" && <label>Pick a {kind}<select disabled={paused} value={id} onChange={event => setChoice(event.target.value)}>
        {options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select></label>}
    </div>
    <div className="practice-actions section-gap">
      <div><button className="primary" aria-describedby="quick-duration" disabled={paused} onClick={() => void choose(quick.activityIds)}>
        <Icon name="leaf" size={16} /> Quick Play
      </button><p id="quick-duration">{quick.activityIds.length} {quick.activityIds.length === 1 ? "activity" : "activities"}{quick.activityIds.length >= 4 ? " · about 5 minutes" : ""}</p></div>
      <div><button className="secondary" aria-describedby="big-duration" disabled={paused} onClick={() => void choose(big.activityIds)}>
        <Icon name="trail" size={16} /> Big Adventure
      </button><p id="big-duration">{big.activityIds.length} {big.activityIds.length === 1 ? "activity" : "activities"}{big.activityIds.length >= 8 ? " · about 10 minutes" : ""}</p></div>
      <button className="secondary" onClick={onAdventure}>Back to Adventure</button>
      {choosing && checkpoint && <button className="secondary" onClick={keepCurrent}>Keep current set</button>}
    </div>
  </section>;
}
