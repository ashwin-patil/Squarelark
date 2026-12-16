import { useLayoutEffect, useRef, useState } from "react";
import { worldDefinitions } from "../../engine";
import { classicStops, destinationFor, journeyWorld, stopsFor, type JourneyStop } from "../../journey";
import type { Learner } from "../../learning";
import { Avatar, Icon } from "../FieldGuide";
import { hasLandmark, Landmark, TrailBloom, TrailScenery, type LandmarkId } from "./JourneyArt";
import styles from "./JourneyMap.module.css";

type Props = {
  profile: Learner;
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
  return <JourneyMapView key={`${id}:${journey.run}:${journey.cursor}`} {...props} />;
}

function JourneyMapView({ profile, onContinue, onSelect, onReplay, onExplore, onDoneForNow }: Props) {
  const [all, setAll] = useState(false);
  const focusOnViewChange = useRef(false);
  const routeHeading = useRef<HTMLHeadingElement>(null);
  const currentButton = useRef<HTMLButtonElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (!focusOnViewChange.current) return;
    focusOnViewChange.current = false;
    if (all) {
      routeHeading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
      return;
    }
    const savedAction = currentButton.current ?? replayButton.current;
    const target = savedAction?.disabled ? heading.current : savedAction;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [all]);

  const { journey, settings } = profile;
  const route = stopsFor(journey);
  const classic = route === classicStops;
  const cursor = journey.cursor;
  const current = route[cursor];
  const buddyAt = Math.min(cursor, route.length - 1);
  const start = Math.min(Math.max(0, buddyAt - 2), route.length - stopCount);
  const routePoints = paths[buddyAt - start];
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
        points={routePoints.map(slot => points[slot])} crossings={stops.map(stop => stop.crossing)} />}
      <ol role="list" aria-label="Recommended journey stops" start={all ? 1 : start + 1}
        className={`journey-map-stops ${all ? styles.ordered : styles.nearby}`}>
        {stops.map(({ stop, index, world, landmark, offset, crossing }) => {
          const here = index === cursor;
          const completed = index < cursor;
          const status = completed ? "Completed stop" : here ? "Current stop" : "Upcoming stop";
          const slot = routePoints[offset];
          const descriptionId = `map-details-${stop.id}`;
          return <li key={stop.id} style={all ? undefined : { gridColumn: slot % 3 + 1, gridRow: Math.floor(slot / 3) + 1 }}>
            <button type="button" ref={here ? currentButton : undefined} className={styles.stop}
              aria-label={`${stop.title}, ${status}${here ? ", recommended next" : ""}`}
              aria-current={here ? "step" : undefined} aria-describedby={descriptionId} disabled={settings.paused}
              onClick={() => here ? onContinue() : onSelect(stop, index)}>
              {!all && <span className={styles.landmark} aria-hidden="true">
                <Landmark id={landmark} />
                {completed && <span className={styles.bloom}><TrailBloom /></span>}
                {index === buddyAt && <span className={styles.buddy} data-testid="map-buddy"><Avatar animal={profile.avatar} /></span>}
              </span>}
              <span className={styles.sign}>
                <span className={styles.number} aria-hidden="true">
                  {completed && <Icon name="check" size={10} />}{index + 1}
                </span>
                <strong>{stop.title}</strong>
                <small>{status}</small>
                {all && <small>{world}{crossing && " · Bridge into this world"}</small>}
              </span>
            </button>
            <span id={descriptionId} hidden>Stop {index + 1} of {route.length}. {crossing ? "Bridge to " : ""}{world}.</span>
          </li>;
        })}
      </ol>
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
