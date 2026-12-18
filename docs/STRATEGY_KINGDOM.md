# Thinking Island and Strategy Kingdom

These nine pairs of original positions ask children to look at one small change at a time. Find reply-focused boards (knight room, keeping a piece and room for another step) in Thinking Island and the other comparisons in Strategy Kingdom. First compare two plans, guess what the other side might do, and reveal one possible reply. Choose again from the starting board, then try the same idea on a different board. The plans and replies are authored examples, not opponent predictions or claims about the best move.

| Idea | First board | New board |
| --- | --- | --- |
| Knight room | Room to hop | Watch the middle |
| Free a bishop | Open the window | Find the other window |
| Rook on a pawn-free file | Find an empty lane | Check the whole lane |
| Bring an inactive piece out | Give a friend a job | Pick a helper |
| Keep a piece out of immediate reach | Keep your bishop | Look before taking |
| Pawn shelter | A pawn in front | Find shelter from this side |
| Pawn neighbors | Step beside a friend | Find the neighbor |
| Pawn chain | A pawn has your back | Find the pawn behind |
| Space for another step | Leave room to grow | Save a step |

Use the **plan buttons** to pick a line, **Preview this plan** to see the first move, and **See their reply** when ready. Either side can make other legal moves; ask “What else could they do?” rather than memorizing the reply. The board and buttons work with a keyboard; a reply waits for a button press, and Listen is optional. A preview or answer-revealing retry is assisted, even if the learner returns to the original board. On the new board, no preview is needed to choose. Either plan can complete the bring-a-friend-out boards; the explanation names what that piece can do, without ranking the whole position.

**Review evidence:** [Authored positions](../content/strategy.json) and [AC-01 fixtures](../tests/app/strategy.test.ts) cover both legal plies, bounded observations and the centralizing/material counterexamples. These are composed positions, not claims about their game history. [Registration and recall fixtures](../tests/app/strategy-registration.test.ts) and [browser scenarios](../tests/e2e/strategy.spec.ts) cover AC-02. The curriculum treats the new layout as an unguided example at the apply stage: the existing transfer metadata requires an unguided source, unlike these guided comparisons.

For **AC-03**, a chess reviewer should check the explanations and whether the displayed reply makes the contrast fair; a caregiver should check whether a child can say what changed, what is threatened or what might improve, without first learning terms like “open file” or “pawn structure.” Neither review is established by automation.
