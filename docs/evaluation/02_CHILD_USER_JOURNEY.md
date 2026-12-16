# Child journey and the two-mode decision

AC-04/08; [findings](01_MVP_EVALUATION.md), [screen proposals](06_UX_REDESIGN.md). Existing paths below are source/runtime observations. Proposed journeys and dialogue are design hypotheses, not observed child behavior.

## Existing information architecture

```mermaid
flowchart TD
  A[Open] --> B{Saved active explorer?}
  B -->|No| C[Avatar / optional name / Create explorer]
  B -->|Yes| D[Today: Knight Trail]
  C --> D
  D --> E[Piece identity]
  E --> F[Highlighted coordinate]
  F --> G[Six knight capture tasks]
  D --> N[Six persistent section tabs]
  N --> H[Daily: four or five selected stops]
  N --> I[Worlds: any of 50 activities]
  N --> J[Treasure room / badge criteria]
  N --> K[Journal / calendar / evidence]
  N --> L[Grown-ups / arithmetic entry]
  H --> M[Finish / optional Explore for fun]
  I --> O[Mission / hint / Show me / restart]
  O --> I
```

Completing an activity persists records; leaving a route does not persist its transient piece positions. Reload lands on Today, not necessarily the screen just left. Saved unfinished daily outings keep their cursor even across dates.

| Screen / purpose | Actions and decisions | Reading / mental model | Likely confusion; child necessity |
|---|---|---|---|
| Explorer entry: local identity | 3 avatars, optional name, create; returning profile choices grow with profile count. Required decisions: proceed; avatar default avoids mandatory choice. | "Explorer", optional form field, submit label. | Looks like setup rather than play; profile identity needed, form not necessarily needed. |
| Today: first trail | Start/continue, six tabs, profile switch, completed replays, expandable parent summary. One recommended mission but many exits. | Understand ordered stops and completion. | "Today" and "Daily adventure" compete. Child needs one continuation, not both. |
| Daily: short selected outing | Start/resume or Explore for fun, six tabs, stop list. | Four/five ordered stops, date and cursor. | Similar presentation but a different mission sequence from Today. Useful routine, redundant entry architecture. |
| Worlds: free catalog | 4 world buttons; selected world exposes 12/8/12/18 mission buttons. | Read activity names and infer difficulty. | All advanced activities selectable; freedom is useful, undifferentiated grid is not. |
| Mission: learning action | Identify among 6 pieces, tap source/destination or select set/check; hint -> Show me; restart, back, Listen, expandable rules, profile switch. | Rule text, piece names, coordinates, move limit, selection state. | Rules and interaction convention arrive together; task is essential, surrounding prose is not. |
| Success: acknowledgment | Continue or back/switch. | "Nicely explored", keepsake text. | Ordinary success can hide a new mastery badge; child needs a visible result and stop option. |
| Treasure room | See castle, 10 badge cards, 5 participation milestones; earned badges link to evidence. | Three variants/two sessions/independently. | Adult verification mixed with child ownership. Keep child keepsakes, relocate criteria. |
| Journal | Month arrows, up to 31 date buttons, history, pagination and evidence navigation. | Dates, timezones, sessions, content version, assistance. | Valuable parent tool; unnecessary top-level child destination. |
| Grown-ups | Arithmetic gate; profile, length, pause, familiar topics, backup, destructive confirmations. | Extensive adult reading intentionally required. | Appropriate adult complexity; not a child task. |

## First 30 seconds, two minutes and five minutes

This is a **heuristic walkthrough**, not a timed child trial. Automation achieved identity success in 0.815-1.120 seconds in the retained capture by using known selectors; those numbers cannot support a developmental claim.

| Window | What implementation makes possible | Hypothetical child's questions | What to measure with a child |
|---|---|---|---|
| First 30 seconds | Optional-name create -> Today -> Start -> knight identification. Minimum three purposeful taps to first success with defaults. | "Is this picture a game? Which button starts it? Do I need to type?" | Spontaneous first tap; adult prompts; time until a meaningful game action, not arbitrary screen taps. |
| First two minutes | Identity, coordinate and first knight task can be reached without time locks. Reward is after the third task, not the first identity success. | "What is d4? Why did my horse not go there? Where is help?" | Whether the child distinguishes selecting from moving and can find assistance. |
| First five minutes | Six related knight tasks, daily or free worlds are all accessible. | "Is this the same game? What did I earn? Can I stop?" | Voluntary replay, explanation through action, support required and stopping comfort. |

Hypotheses: a picture-based start may reduce translation; a playable straight-line challenge may teach cause/effect sooner than a coordinate detour; some movement-familiar children may welcome immediate knight practice. Test, do not universalize.

## Practice versus Adventure

| Alternative | Strength | Cost / failure mode | Decision |
|---|---|---|---|
| Two equal child-selectable modes | Explicit choice for children who already understand practice versus story. | Abstract decision before play; duplicate navigation/content and potential rewards imbalance. Same exercises under two skins would not solve F02/F07. | Do not add now. |
| One compulsory story path | Clear next action and coherent teaching. | Familiar learners may dislike repetition; creative exploration becomes gated. | Too restrictive by itself. |
| **Game-led path plus optional favorites/replay** | One next step, embedded discovery, familiar activities still immediately available. Same objective and history can serve teaching and practice. | Must visibly distinguish guided help from independent transfer; avoid hiding replay. | **Recommended MVP direction, pending human review.** |
| Parent selects teaching/practice setting | Reduces child menu decisions; supports known skills. | Adult must understand curriculum and may accidentally skip prerequisites. | Optional parent control later; existing familiar-topic controls need clearer meaning first. |

Teaching through games requires the rule to cause a useful world action: a rook beam reaches the apple only along an unblocked line; a wrong direction shows the blocked beam; a later varied layout tests transfer. Practice repeats an already understood objective. Both can coexist without being separate modes.

Do not equate "story" with long dialogue. One short request and a visible consequence can be enough. Do not equate free play with learning mastery; exploration is participation until the child solves a novel objective without guidance.

## Proposed architecture and independence

```mermaid
flowchart TD
  A[Open: familiar buddy] --> B[Play / Continue: one recommended action]
  A --> C[Favorites: familiar illustrated games]
  A --> D[My keepsakes: visible earned objects]
  A --> E[Grown-ups: records and settings]
  B --> F[Watch / Copy]
  F --> G[Explore: rule has visible consequences]
  G --> H[Try a new layout independently]
  H --> I[Result / keepsake]
  I --> J[Rest here]
  I --> C
```

Current estimated independence, not certification: identity and guided coordinate = independent after demonstration; knight/rook/bishop routes = occasional help for a movement-familiar learner, continuous help risk for zero knowledge; threat/fork/pawn exceptions = occasional to continuous help depending on prerequisites. Entry/navigation = occasional help for a non-reader; journal/settings = adult-led. No flow is labeled universally fully independent without observation.

## Complete proposed experiences

### 1. First-ever session: the tower's garden

Target stage 0->1; willing child, sound optional. Use a short local profile default; do not ask for a name first.

1. **Home:** one tower beside an unlit flower on a small, clearly bounded board patch. Large play symbol. Buddy: "Help me reach the flower." Equivalent silent pointing cue and pulsing start affordance.
2. **Watch:** tower is paired with recognizable rook art. A beam runs along one straight row to the flower, then fades. "Straight across." Replay is available; reduced-motion mode shows ordered still frames.
3. **Copy:** tower selected automatically; child taps the flower. It lights immediately. No capture, coordinate label or competing target yet.
4. **Discover:** flower moves above the tower. Child chooses a reachable target. A diagonal touch gives a short orthogonal guide, not a failure screen. "Try a straight path."
5. **Transfer:** a new simple layout with guidance withdrawn. One successful choice demonstrates this small concept only. Prior watch/copy stays assisted; transfer is a distinct content item.
6. **Keep and stop:** child places the lit flower in a tiny garden. "You helped it bloom." Large rest/home action, smaller replay. No countdown or automatic next lesson.

Learning-game test: would the flower task still make sense if the chess geometry disappeared? No: reaching it requires discovering the rook's rule. Decorative theme alone would fail this test.

### 2. Daily adventure: the horse's picnic

Target stage 2, with established knight movement and capture distinction. No need to repeat the stage-0 sequence.

1. **Home:** familiar horse, saved basket if unfinished. "Two apples are waiting." Main action resumes the actual activity or clearly announces a fresh board.
2. **Warm-up:** one known legal jump collects an apple represented as a non-piece goal. No time score.
3. **Choice:** two possible paths, one harmless blocker that knights can jump. Child chooses a route. The leap visibly explains why it works.
4. **Mistake/help:** "Watch my jump?" with a replay icon. First clue identifies the actor, next shows jump structure, then a demonstration. None removes a reward or claims independent mastery.
5. **Transfer:** rearranged apple locations. If assistance was needed, offer a simpler similar challenge, not a harder punishment.
6. **Finish:** basket goes to the picnic table; one visible keepsake if a milestone was actually earned. "Picnic ready. Let's rest." Tomorrow's invitation is optional, never "Don't lose your streak."

Begin with two meaningful activities rather than assuming four/five is the correct length; let real-child observation inform a later default.

### 3. Parent-child weekend: protect the treasure

Target stage 3; both know rook/bishop attack geometry. No claims about checkmate or full king legality.

1. **Home/favorites:** grown-up and child choose a cooperative treasure board. Brief parent note says this is a protection exercise, not full chess.
2. **Build:** parent places treasure on one of two marked squares; child chooses a rook guard. "Where can your tower help?"
3. **Predict:** child paints the guard's reachable squares. Tap-to-paint supports children who do not want to drag.
4. **Try:** parent moves a blocker into the beam. "What changed?" The child adjusts the guard; visible geometry confirms or explains the result.
5. **Switch roles:** child constructs a small challenge for the parent with bounded legal placements. This is a later capability, not required for the first milestone.
6. **Reflect/stop:** both point to the protected square. A local printable-style achievement card is optional future work, not an online share or compulsory reward. "We found two ways to help." End without an invitation to grind.

## Validation before committing to two modes

Use the [observation guide](08_PARENT_OBSERVATION_GUIDE.md) to compare one recommended play action with a two-choice prototype. Record whether the child can explain choices through behavior, independently find a favorite and transfer a concept to a plain chess presentation. If distinct intentions recur and the labels help rather than confuse, approve a later two-mode experiment. Do not infer this from adult preference or an A/B engagement metric alone.
