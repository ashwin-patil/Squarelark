import { caregiverProgress } from "../caregiverProgress";
import { advancedAdvice } from "../advanced";
import type { Learner } from "../learning";
import { practiceSkills } from "../practice";

type Props = {
  profile: Learner;
  clock: Parameters<typeof caregiverProgress>[1];
  onEvidence: (eventId: string) => void;
  onPractice: (conceptId?: string) => void;
};

const skillNames = new Map(practiceSkills.map(({ id, name }) => [id, name]));
const visionNames = new Map([
  ["vision.coordinates", "Vision coordinates"],
  ["vision.memory", "Board memory"],
  ["vision.changes", "Board scanning"],
  ["vision.patterns", "Pattern matching"],
  ["vision.move-prediction", "Move prediction"],
  ["vision.defenders", "Finding defenders"],
  ["vision.safe-squares", "Finding safe squares"],
]);
const skillLabel = (id: string) => skillNames.get(id) ?? visionNames.get(id) ?? id;
const readinessLabels = {
  Discovered: "Just getting started",
  Learning: "Practising the skill",
  Growing: "Tried independently",
  Remembered: "Remembered after a gap",
  Mastered: "Repeated recall and a different board",
};
const exampleLabels = {
  unknown: "Older record: help or result not clear",
  supported: "With support",
  "completion-only": "Completed; not counted as independent recall",
  independent: "Independent",
  delayed: "Independent after a gap",
};

export default function CaregiverSkills({ profile, clock, onEvidence, onPractice }: Props) {
  const { skills, due, recommendation, recommendationEvidence } = caregiverProgress(profile, clock);
  const events = new Map(profile.history.map(event => [event.id, event]));
  return <section className="paper section-gap caregiver-skills" aria-labelledby="caregiver-skills">
    <h2 id="caregiver-skills">Skill progress for {profile.name}</h2>
    <p className="lede">Skill readiness describes what this explorer has shown on these activities. It is not a chess rating, rank, or test result.
      Lark Stars are rewards, practice days show participation, and badges mark separate milestones.</p>
    <p>The app can see its own hints, demonstrations and guided boards, but not help someone gives in person.
      An entry with no app help may still be a quick correction, not independent recall.</p>
    {!skills.length && <p>Not enough recorded practice yet to describe skill readiness.</p>}
    <h3>Suggested next practice</h3>
    <p>{recommendation.suggestion.label} {recommendationEvidence?.explanation}</p>
    <div className="actions-row">
      <button className="secondary" disabled={profile.settings.paused} onClick={() => onPractice()}>Open suggested Quick Play</button>
      {recommendationEvidence && <button className="text-action" onClick={() => onEvidence(recommendationEvidence.eventId)}>See why in the journal</button>}
    </div>
    <h3>Optional Puzzle Masters</h3>
    <p>Try a stretch puzzle after 4 independent solves on the last 5 different boards in 30 days,
      across at least 2 days. One must be a first try on a new layout after a linked independent example
      in that time. Repeats replace the same board. Help and misses are practice, not independent solves.
      This suggestion is an experiment, not a score. Warm-ups and guided play stay open.</p>
    {advancedAdvice(profile, clock).map(({ name, topic, successes, days, ready, rows, transfer }) =>
      <details key={topic}>
        <summary>{name}: {ready ? "Try a stretch puzzle" : "Try a warm-up"} · {successes} of {rows.length} independent,
          {" "}{days} {days === 1 ? "day" : "days"} · {transfer ? "new layout solved" : "no fresh transfer yet"}</summary>
        {!rows.length ? <p>Not enough recent evidence. A break is fine.</p> :
          <ul>{rows.map(({ event, independent, source }) => <li key={event.id}>
            <button className="text-action" onClick={() => onEvidence(event.id)}>
              {event.title} ({event.localDate}): {independent ? "Independent" : "Practice or support"}
            </button>
            {source && <button className="text-action" onClick={() => onEvidence(source.id)}>
              New layout after {source.title} ({source.localDate})
            </button>}
          </li>)}</ul>}
      </details>)}
    <h3>Ready to revisit</h3>
    {due.length ? <ul>{due.map(({ conceptId, reason, explanation, practiceScope }) => <li key={conceptId}>
      <strong>{skillLabel(conceptId)}</strong><p>{explanation}</p>
      <div className="actions-row">
        {practiceScope && <button className="secondary" disabled={profile.settings.paused}
          onClick={() => onPractice(practiceScope.id)}>Practise {skillLabel(conceptId)}</button>}
        <button className="text-action" onClick={() => onEvidence(reason.eventId)}>Journal reason for {skillLabel(conceptId)}</button>
      </div>
    </li>)}</ul> : <p>No revisit is due right now. Exploring or taking a break is fine.</p>}
    {!!skills.length && <details className="section-gap"><summary>Recent skill examples</summary>
      <ul>{skills.map(({ conceptId, readiness, examples }) => <li key={conceptId}>
        <strong>{skillLabel(conceptId)}</strong>: {readiness ? readinessLabels[readiness] : "Not enough evidence yet"}
        {!!examples.length && <ul>{examples.map(({ eventId, kind }) => {
          const event = events.get(eventId);
          return <li key={eventId}><button className="text-action" onClick={() => onEvidence(eventId)}>
            {exampleLabels[kind]}: {event?.title} ({event?.localDate})
          </button></li>;
        })}</ul>}
      </li>)}</ul>
    </details>}
    <p className="lede section-gap"><strong>Try it on a different board:</strong> Move the pieces to new starting squares and ask,
      &quot;Can you show me the same idea here and explain your move?&quot; Give help if needed; one try does not prove mastery.</p>
  </section>;
}
