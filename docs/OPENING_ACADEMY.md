# Opening Academy

Opening Academy is a world for ages 5–7 under **Practice → Explore worlds**. Read the Move still teaches notation; nothing in the Academy asks a child to read or type it.

- **Set up the army:** Point to the light corner on the right, find the queen on her color, and let White start.
- **Try a plan:** Practice the center, development, opening lines, castling, connected rooks and noticing threats. Several moves can serve the same purpose. Accepted choices are examples, not rankings or a complete list of good moves. A legal move that doesn't fit the card's goal is not an illegal move.
- **Copy an example:** The Italian, Queen's Pawn and Scotch show a few legal moves, not a script to follow against every reply. The board shows both sides' moves; the move names are optional.
- **Look again:** When Black answers with a different pawn, choose a useful move for the new board. Against the early queen and bishop, guard the pawn or block an attack instead of following a development plan blindly. Spaced recall keeps these goals separate: developing after an unfamiliar reply doesn't count as recovering from a missed mate threat.

Use the board highlights and Listen before reading move names. Ask, “What did your piece do for your team?” Let the child point, move a piece or explain in their own words. After a copied example, try an open card without the arrows or Show me. Highlights that teach a named example are part of copying, not evidence that the child independently chose a strategic move.

## Review

**AC-01:** `tests/app/opening-academy.test.ts` replays the authored inventory, legal histories, accepted branches and named examples, and rejects illegal and unsafe continuations.

**AC-02:** `tests/e2e/opening-academy.spec.ts` exercises the Practice entry, both sides, copy and open choices, unexpected reply, immediate threat, visual cues, help, replay and offline play.

**AC-03 — needs human review.** Have a chess reviewer check that every accepted move illustrates its stated purpose in that specific position. The open cards intentionally accept a small set of illustrating moves, not every playable continuation; the Scholar's Mate card accepts moves that stop immediate mate and make the stated defense visible. A caregiver should observe a child spotting the purpose of a move on a fresh board without reciting notation. Record the observed explanation or gesture, help used, and where reading or interaction got in the way. Automated checks and agent review do not establish this outcome.
