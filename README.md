# leftunsaid

[![CI](https://github.com/hunainnoman/leftunsaid/actions/workflows/ci.yml/badge.svg)](https://github.com/hunainnoman/leftunsaid/actions/workflows/ci.yml)

**Finds what your ticket left unsaid, before anyone builds it.** A plugin for Claude Code.

![Five versions of one ticket, splitting wherever the ticket was silent](docs/report.png)

A ticket says *"customers can cancel their subscription."* Does access end now, or at the end of the month? Is there a refund? AI rarely stops to ask. It guesses, writes clean code, and you find out weeks later.

leftunsaid doesn't ask a model whether your ticket is clear. Several AIs **build the ticket separately**, every version is run through the same situations, and you see the decisions nobody made. That includes the ones every AI silently guessed the same way.

## Use it in Claude Code

```
/plugin marketplace add hunainnoman/leftunsaid
/plugin install leftunsaid@leftunsaid
```

Then, in any project:

```
/leftunsaid:check path/to/ticket.md
```

Need to ask your client first? Come back any time with `/leftunsaid:decide Q1=A, Q2=B, Q3=your own rule`.

You can also paste the ticket text, or just ask *"what's missing from this ticket?"* Claude handles the rest:

1. Reads your code first, so it doesn't ask about things you've already settled
2. Builds and compares the versions in the background
3. Asks you the open questions in plain language. It never answers them for you
4. Writes the tightened ticket and tests, and can prove that the gaps are closed
5. Remembers the answers, so the next ticket [starts from them](#it-remembers-your-answers)

It uses your existing Claude login, with no API key. You need Node 22.13 or newer.

## It remembers your answers

Every answer is saved in `leftunsaid.decisions.md` in your project, grouped by feature:

```markdown
## Customer subscription cancellation

- **Access after cancelling:** A customer who cancels must lose access to their plan the moment they cancel.
- **Refund for the unused month:** Cancelling must immediately refund the customer for the unused share of the month already paid for.
```

The next ticket starts from the rules that matter to it, so settled questions aren't asked again. If a ticket contradicts one, you're asked whether to keep the earlier decision or change it, with both wordings side by side.

It's an ordinary file. Commit it, review it in pull requests and edit it by hand. Changing an answer updates its line, and your own edits are left alone.

An AI decides which saved rules matter and spots the contradictions. It has to quote the ticket's exact words, but this is reading, not a result proven by running code. If it misses a rule, you may be asked about it again.

## What we found

Three ordinary-looking tickets, five versions each (2 Opus, 2 Sonnet, 1 Haiku):

- The tickets left **32 decisions** open.
- **9 of the 13 rated high-impact were guessed identically by every AI.** Comparing versions, or asking a second model to review, could easily miss them.

After answering the questions, we rebuilt every version with the same models. Many of our answers were deliberately ones that no AI had picked.

| Ticket | Open decisions | Same behaviour in every version | Checks on our decisions passed |
|---|---|---|---|
| [Cancel a subscription](examples/tickets/cancel-subscription.md) | 6 | 61% → 83% | 45% → 99% |
| [Book a meeting room](examples/tickets/meeting-rooms.md) | 14 | 52% → 79% | 38% → 98% |
| [Discount codes](examples/tickets/discount-codes.md) | 12 | 60% → 88% | 53% → 100% |

This is three tickets written for the demo and one run of each, not a benchmark. The impact ratings are an AI's judgement. The checks come from the same situations that raised the questions, so they show that the answers were followed, not that the software is finished. Seven checks were updated and left out of the scores, as explained [below](#when-answers-affect-each-other). The full recordings are in [`examples/runs`](examples/runs).

## How it works

1. **Neutral interface.** A planner designs a small set of actions and queries that can show any reasonable reading of the ticket without choosing one.
2. **Blind builds.** Each AI implements the ticket separately and never sees the others.
3. **Situations.** One set is written from the ticket alone. A second is written after reading all the versions, to find what tells them apart.
4. **Run and compare.** Every version runs every situation on a simulated clock. Plain code compares the results, with no AI involved. Different error wording isn't a difference, and a crash isn't a disagreement.
5. **Challenge the shared guesses.** For each rule that every version assumed, leftunsaid builds a version with only that rule flipped. If running it proves that the result changes, it becomes a question.
6. **Ask.** The differences become a few plain-English questions, each with its evidence.

**AI proposes, running code decides.** A model writes the wording of a question, but it can't invent a disagreement or change which version did what.

![A question with its evidence](docs/question.png)

## Use it from the command line

It has no dependencies. From a clone, run `npm link` once to get the `leftunsaid` command.

```bash
leftunsaid ticket.md                                  # or "ticket text", or - for stdin
leftunsaid resolve .leftunsaid/ticket                  # answer in the terminal
leftunsaid resolve .leftunsaid/ticket --answers "Q1=A,Q2=B,Q3=Keep access for 7 days"
leftunsaid resolve .leftunsaid/ticket --no-save        # don't remember these answers
leftunsaid verify .leftunsaid/ticket                   # rebuild and measure again
leftunsaid show .leftunsaid/ticket                    # print a saved run
leftunsaid demo                                       # a recorded run, no AI needed
leftunsaid doctor                                     # check your setup
```

Each run folder contains:

| File | What it is |
|---|---|
| `report.html` | Interactive report in one file that works offline |
| `questions-for-client.txt` | The questions, ready to paste into an email |
| `ticket.tightened.md` | Your ticket plus the decisions |
| `decisions.test.mjs` | Tests for the decisions; connect them to your code with a small adapter |
| `versions/` | The code each AI wrote |

`--fail-on high` exits with code 1 while high-impact questions are open, so it can guard a pipeline. `--json` prints a short summary, and `run.json` holds everything. `--decisions <file>` keeps the answers somewhere else, for example one file per package.

### When answers affect each other

A test records what happened under one answer, and another answer can change that result. If you extend a waiting time to 30 minutes, a test expecting a release after 15 is wrong. `verify` looks for tests that every rebuilt version contradicts in the same way. A reviewing AI then sees both results without being told which is which. If it picks the new one, the test is updated, listed in the report and **left out of the score**. Run `verify` before relying on the tests.

### Other models

```bash
leftunsaid ticket.md --agents "opus,sonnet,cmd:your-ai-cli --flags"
```

`cmd:` runs any command that reads a prompt on stdin and prints the answer. Set the planner with `--planner`.

## Cost

Each ticket took 14 to 15 AI calls and about two minutes, worth roughly $1 to $2 at API list prices. `verify` adds five or six calls. Once you have saved decisions, each check makes one more. Everything is cached, so repeating a run is free. Use it on tickets where a wrong guess is expensive, not on every small fix.

## Limits

- It suits **business rules**: billing, permissions, bookings, workflows. It doesn't judge visual design, performance or integrations.
- It can miss things. If no situation touches a gap and no challenge targets it, you won't hear about it.
- The common interface makes some assumptions of its own. The report lists them.
- Your ticket and your saved decisions are sent to the AI models you choose.
- Generated code runs in a separate Node process with no file or process permissions, inside an isolated context with time limits. That is solid protection against accidents, not a guarantee against hostile code, so don't feed it tickets from people you don't trust.

## Contributing

`npm test` runs everything in a few seconds without calling an AI. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## Licence

MIT
