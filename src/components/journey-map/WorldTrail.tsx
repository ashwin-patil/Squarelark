"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { worldDefinitions } from "../../engine";
import type { Learner } from "../../learning";
import { worldTrailFor, type TrailWorldId, type WorldTrailActivity, type WorldTrailStop } from "../../worldTrails";
import { Icon } from "../FieldGuide";
import { hasLandmark, TrailScenery } from "./JourneyArt";
import styles from "./WorldTrail.module.css";

type Props = {
  profile: Learner;
  worldId: TrailWorldId;
  onWorld: (id: TrailWorldId) => void;
  onStart: (activity: WorldTrailActivity, replay?: boolean) => void;
  onBeginnerJourney: () => void;
  onVision: () => void;
  onNotation: () => void;
};

const points = [[100, 55], [300, 55], [500, 55], [500, 165], [300, 165]] as const;
const labels = { completed: "Completed", current: "Suggested next", upcoming: "Upcoming" };

export function WorldTrail({ profile, worldId, onWorld, onStart, onBeginnerJourney, onVision, onNotation }: Props) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusTrail = useRef(false);
  useLayoutEffect(() => {
    if (!focusTrail.current) return;
    focusTrail.current = false;
    heading.current?.focus();
  }, [worldId]);

  const { world, next, nearby, stops, completed, total, nextWorld } = worldTrailFor(worldId, profile);
  const trailComplete = completed === total;
  const first = stops[0];
  const paused = profile.settings.paused;
  const firstUnfinished = nearby.findIndex(stop => stop.status !== "completed");
  if (!hasLandmark(world.id)) throw new Error(`Missing world trail landmark for ${world.id}.`);

  function stopLink(stop: WorldTrailStop, nearby: boolean) {
    const description = <>
      <strong>{stop.number}. {stop.title}</strong>
      <small>{labels[stop.status]}{stop.status === "completed" ? " · Replay" : ""}{stop.optional ? " · Optional" : ""}</small>
    </>;
    return <li key={stop.id}>
      {nearby && stop.status === "current" ? <span className={styles.stop} aria-current="step">{description}</span>
        : <button type="button" className={styles.stop} disabled={paused} onClick={() => onStart(stop, stop.status === "completed")}>
          {description}
        </button>}
    </li>;
  }

  return <section className={`paper ${styles.trail}`} aria-labelledby={`${id}-title`}>
    <div className={styles.chooser}>
      <label htmlFor={`${id}-world`}>Choose a world</label>
      <select id={`${id}-world`} value={worldId} onChange={event => {
        const selected = worldDefinitions.find(definition => definition.id === event.currentTarget.value);
        if (selected) onWorld(selected.id);
      }}>
        {worldDefinitions.map(definition => <option key={definition.id} value={definition.id}>{definition.name}</option>)}
      </select>
    </div>
    <header>
      <p className="eyebrow">{world.level} · World trail</p>
      <h2 id={`${id}-title`} tabIndex={-1} ref={heading}>{world.name}</h2>
      <p role="status">{trailComplete ? "Trail complete. " : ""}{completed} of {total} trail stops completed.</p>
      {next && <button type="button" className="primary" disabled={paused} onClick={() => onStart(next)}>
        {next.resume ? "Resume:" : "Next:"} {next.title} <Icon name="arrow" size={16} />
      </button>}
    </header>
    <div className={styles.scenery} aria-hidden="true">
      <TrailScenery id={world.id} points={points.slice(0, nearby.length)} crossings={[]}
        travelled={Math.max(0, (firstUnfinished < 0 ? nearby.length : firstUnfinished) - 1)} />
      {nearby.map((stop, index) => <span key={stop.id} className={styles.pin} data-state={stop.status}
        style={{ left: `${points[index][0] / 6}%`, top: `${points[index][1] / 2.2}%` }}>{stop.number}</span>)}
    </div>
    <ol className={styles.stops} role="list" start={nearby[0]?.number} aria-label="Nearby world trail stops">
      {nearby.map(stop => stopLink(stop, true))}
    </ol>
    <div className="actions-row">
      {nextWorld && <button type="button" className="secondary" onClick={() => {
        focusTrail.current = true;
        onWorld(nextWorld.id);
      }}>Next world: {nextWorld.name} <Icon name="arrow" size={16} /></button>}
      {trailComplete && <button type="button" className="secondary" disabled={paused} onClick={() => onStart(first)}>
        Revisit {first.title}
      </button>}
      <button type="button" className="text-action" onClick={onBeginnerJourney}>
        {trailComplete && !nextWorld ? "Finish and return to Journey map" : "Back to Journey map"}
      </button>
    </div>
    {world.id === "vision" && <div className="actions-row">
      <button type="button" className="secondary" onClick={onVision}>Open Vision practice</button>
      <button type="button" className="secondary" onClick={onNotation}>Open Read the Move</button>
    </div>}
    <details key={`${profile.id}:${worldId}`} className={styles.all}>
      <summary>All stops in {world.name}</summary>
      <ol className={styles.stops} role="list">{stops.map(stop => stopLink(stop, false))}</ol>
    </details>
  </section>;
}
