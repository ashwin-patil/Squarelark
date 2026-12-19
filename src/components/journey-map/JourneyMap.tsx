import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { worldDefinitions } from "../../engine";
import { classicStops, destinationFor, journeyWorld, stopsFor, type JourneyStop } from "../../journey";
import type { Learner } from "../../learning";
import { castleTrailTowers } from "../../rewardProgress";
import { Avatar, firstKnight, Icon } from "../FieldGuide";
import { hasLandmark, Landmark, TrailBloom, TrailKeep, TrailScenery, trailSegment, type LandmarkId } from "./JourneyArt";
import styles from "./JourneyMap.module.css";

export type JourneyDeparture = {
  profileId: string; run: number; resetId?: string; position: number; sessionId: string;
};

type Props = {
  profile: Learner;
  departure?: JourneyDeparture;
  onContinue: () => void;
  onSelect: (mission: JourneyStop, index: number) => void;
  onReplay: () => void;
  onExplore: () => void;
  onDoneForNow: () => void;
};

const classicLandmarks: Readonly<Record<string, LandmarkId>> = {
  "Foundation garden": "garden", "Piece Parade": "royals", "Movement Forest": "guardian",
  "Pawn Paths": "paths", "Interactions Garden": "treasure", "Tactics Trail": "tactics",
};

function landmarkFor(id: string): LandmarkId {
  if (!hasLandmark(id)) throw new Error(`Missing journey landmark for ${id}.`);
  return id;
}

const stopCount = 5;
const reducedMotion = "(prefers-reduced-motion: reduce)";
const points = [[100, 55], [300, 55], [500, 55], [100, 165], [300, 165], [500, 165]] as const;
// Follow the numbered trail in DOM order while keeping the saved spot in the upper middle clearing.
const paths = [
  [1, 0, 3, 4, 5],
  [0, 1, 2, 5, 4],
  [3, 0, 1, 2, 5],
  [4, 3, 0, 1, 2],
  [5, 4, 3, 0, 1],
] as const;

export function JourneyMap(props: Props) {
  const { id, journey } = props.profile;
  return <JourneyMapView key={`${id}:${journey.resetId}:${journey.run}:${journey.cursor}`} {...props} />;
}

function JourneyMapView({ profile, departure, onContinue, onSelect, onReplay, onExplore, onDoneForNow }: Props) {
  const [all, setAll] = useState(false);
  const [travelDismissed, setTravelDismissed] = useState(() =>
    typeof window !== "undefined" && window.matchMedia(reducedMotion).matches);
  const focusOnViewChange = useRef(false);
  const routeHeading = useRef<HTMLHeadingElement>(null);
  const currentButton = useRef<HTMLButtonElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (!focusOnViewChange.current) return;
    focusOnViewChange.current = false;
    const savedAction = currentButton.current ?? replayButton.current;
    const target = all ? routeHeading.current : savedAction?.disabled ? heading.current : savedAction;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [all]);

  const { journey, settings } = profile;
  const route = stopsFor(journey);
  const classic = route === classicStops;
  const cursor = journey.cursor;
  const current = route[cursor];
  const buddyAt = Math.min(cursor, route.length - 1);
  const start = Math.min(Math.max(0, buddyAt - 2), route.length - stopCount);
  const routePoints = paths[buddyAt - start];
  const [hereX, hereY] = points[routePoints[buddyAt - start]];
  const from = current && !travelDismissed && departure?.profileId === profile.id &&
    departure.run === journey.run && departure.resetId === journey.resetId && departure.position === cursor - 1 &&
    profile.history.some(event =>
      event.journeyRun === departure.run && event.journeyPosition === departure.position && event.sessionId === departure.sessionId)
    ? points[routePoints[departure.position - start]] : undefined;
  const travel = from && trailSegment(from, [hereX, hereY]);
  const shouldTravel = !!travel;
  useLayoutEffect(() => {
    if (!shouldTravel) return;
    const preference = window.matchMedia(reducedMotion);
    const stopTravel = () => setTravelDismissed(true);
    preference.addEventListener("change", stopTravel);
    return () => preference.removeEventListener("change", stopTravel);
  }, [shouldTravel]);
  const buddyStyle = {
    left: "var(--to-x)", top: "var(--to-y)", "--to-x": `${hereX / 6}%`, "--to-y": `${hereY / 2.2}%`,
    ...(travel && from ? {
      "--from-x": `${from[0] / 6}%`, "--from-y": `${from[1] / 2.2}%`,
      "--mid-x": `${travel.midX / 6}%`, "--mid-y": `${travel.midY / 2.2}%`,
    } : {}),
  } as CSSProperties;
  const towers = all ? 0 : castleTrailTowers(profile).length;
  const pennant = !!firstKnight && !!profile.completed[firstKnight.id];
  const clearing = points.findIndex((_, i) => !routePoints.some(slot => slot === i));
  const limitReached = journey.outingProgress >= settings.sessionLength;
  const stops = (all ? route : route.slice(start, start + stopCount)).map((stop, offset) => {
    const index = all ? offset : start + offset;
    const world = journeyWorld(stop, journey);
    const previous = route[index - 1];
    return {
      stop, index, world, offset,
      landmark: landmarkFor(classic ? classicLandmarks[world] : destinationFor(stop).id),
      crossing: !!previous && journeyWorld(previous, journey) !== world,
    };
  });
  const showAll = (open: boolean) => {
    focusOnViewChange.current = true;
    if (open) setTravelDismissed(true);
    setAll(open);
  };

  return <section className={styles.map} aria-label="Recommended journey map">
    <header className={styles.now}>
      <h1 id="page-title" tabIndex={-1} ref={heading}>Your learning journey</h1>
      <p className={styles.placeLabel}>{current ? <>Current stop {cursor + 1} of {route.length}{classic && " · Classic journey"}</> : "Journey complete"}</p>
      <h2>{current?.title ?? "You’ve reached the end!"}</h2>
      {current && <p className={styles.world}>{journeyWorld(current, journey)}</p>}
      <div className={styles.actions}>
        {current ? <>
          <button type="button" className="primary" data-testid="continue-journey" disabled={settings.paused}
            aria-describedby={limitReached ? "map-outing-limit" : undefined} onClick={onContinue}>
            {limitReached ? "Continue anyway" : "Continue adventure"} <Icon name="arrow" size={16} />
          </button>
          <button type="button" className="text-action" onClick={onDoneForNow}>Done for now</button>
        </> : <button type="button" ref={replayButton} className="primary" disabled={settings.paused} onClick={onReplay}>
          <Icon name="replay" size={16} /> Replay adventure
        </button>}
      </div>
      {limitReached && current && <p id="map-outing-limit" className={`journey-length-note ${styles.outingLimit}`} role="status">
        Your outing is {settings.sessionLength} stops. You can rest or keep going.
      </p>}
    </header>
    {all && <div className={`${styles.tools} ${styles.routeTools}`}>
      <h3 ref={routeHeading} tabIndex={-1}>All {route.length} stops</h3>
      <button type="button" className="secondary" onClick={() => showAll(false)}>{current ? "Back to my stop" : "Back to the finish"}</button>
      <button type="button" className="text-action" onClick={onExplore}>Explore worlds <Icon name="arrow" size={16} /></button>
    </div>}
    <div className={all ? undefined : styles.scenery}>
      {!all && <TrailScenery id={stops[buddyAt - start].landmark}
        points={routePoints.map(slot => points[slot])} crossings={stops.map(stop => stop.crossing)}
        travelled={Math.min(cursor - start, stopCount - 1)} />}
      <ol role="list" aria-label="Recommended journey stops" start={all ? 1 : start + 1}
        className={`journey-map-stops ${all ? styles.ordered : styles.nearby}`}>
        {stops.map(({ stop, index, world, offset, crossing }) => {
          const here = index === cursor;
          const completed = index < cursor;
          const status = completed ? "Completed stop" : here ? "Current stop" : "Upcoming stop";
          const slot = routePoints[offset];
          const descriptionId = `map-details-${stop.id}`;
          return <li key={stop.id} style={all ? undefined : { gridColumn: slot % 3 + 1, gridRow: Math.floor(slot / 3) + 1 }}>
            <button type="button" ref={here ? currentButton : undefined} className={styles.stop}
              data-stop-status={here ? "current" : index === buddyAt ? "finish" : completed ? "completed" : "upcoming"}
              aria-label={`${stop.title}, ${status}${here ? ", recommended next" : ""}`}
              aria-current={here ? "step" : undefined} aria-describedby={descriptionId} disabled={settings.paused}
              onClick={() => here ? onContinue() : onSelect(stop, index)}>
              {all ? <span className={styles.sign}>
                <span className={styles.number} aria-hidden="true">
                  {completed && <Icon name="check" size={10} />}{index + 1}
                </span>
                <strong>{stop.title}</strong>
                <small>{status}</small>
                <small>{world}{crossing && " · Bridge into this world"}</small>
              </span> : <span className={styles.pin} aria-hidden="true">
                {completed && <span className={styles.bloom} data-testid="map-bloom"><TrailBloom /></span>}
                <span>{index + 1}</span>
                {completed && <Icon name={index === buddyAt ? "flag" : "check"} size={14} />}
                {index === buddyAt && <span className={`${styles.buddy} ${travel ? styles.travelling : ""}`}
                  onAnimationEnd={() => setTravelDismissed(true)} style={buddyStyle} data-testid="map-buddy"><Avatar animal={profile.avatar} /></span>}
              </span>}
            </button>
            <span id={descriptionId} hidden>Stop {index + 1} of {route.length}. {crossing ? "Bridge to " : ""}{world}.</span>
          </li>;
        })}
      </ol>
      {!all && towers > 0 && <span className={styles.keep}
        style={{ left: `${points[clearing][0] / 6}%`, top: `${points[clearing][1] / 2.2}%` }}>
        <TrailKeep towers={towers} pennant={pennant} />
      </span>}
    </div>
    {!all && <div className={styles.tools}>
      <button type="button" className="secondary" onClick={() => showAll(true)}>All stops</button>
      <button type="button" className="text-action" onClick={onExplore}>Explore worlds <Icon name="arrow" size={16} /></button>
    </div>}
    <p className={styles.note}>{current
      ? "Unfinished boards start fresh. Playing a different stop won’t move your place."
      : "Replay from Chess Playground or explore any world. Nothing is locked."}</p>
    {!all && stops.filter(stop => stop.crossing).map(({ stop, world }) =>
      <p className={styles.crossing} key={stop.id}><Icon name="trail" size={14} /> <span>Bridge to {world}</span></p>)}
    <details className={styles.guide}>
      <summary>World landmarks</summary>
      <ul role="list">{classic
        ? Object.entries(classicLandmarks).map(([name, id]) => <li key={name}><Landmark id={id} />{name}</li>)
        : worldDefinitions.map(({ name, id }) => <li key={id}><Landmark id={landmarkFor(id)} />{name}</li>)}</ul>
    </details>
  </section>;
}
