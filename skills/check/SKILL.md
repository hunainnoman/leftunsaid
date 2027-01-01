---
name: check
description: Find the decisions a ticket, user story or feature request never made, before it gets built. Several AIs build it separately, the versions are run and compared, and the user gets plain questions, a tightened ticket and tests. Use when the user asks to check, tighten or clarify a ticket or spec, asks what is missing or ambiguous in one, or runs /leftunsaid:check.
argument-hint: "[ticket file, issue number, or the ticket text]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js" *), PowerShell(node "${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js" *)
---

# Check a ticket for undecided rules

Ticket given: $ARGUMENTS

The tool is a command: `node "${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js"`. It is written as `leftunsaid` below; always run the full form, in Bash or PowerShell, from the project's root folder, as a single command with no `cd`, pipe or redirect. That exact form is already approved.

Your job is to run it, put its questions to the user, and hand their answers on. **The decisions belong to the user. Never answer a question for them, and never present the most common guess as the right one.** All versions agreeing only means the models share a habit.

## 1. Get the ticket

- A file: read it. An issue number or link: fetch it with the tools you have. Text: use it as given.
- Nothing given: use the ticket being discussed. If there isn't one, ask for it and stop.
- If you started this yourself and the user did not ask for a check, first say that it takes a few minutes and about 15 AI calls from their Claude usage, and get a yes.
- It suits business rules (billing, permissions, bookings, workflows). For purely visual, performance or infrastructure work, say it is a poor fit and stop.

## 2. Add what the code already decides

Look briefly at the parts of the codebase the ticket touches. Write `.leftunsaid/tickets/<short-name>.md` with the ticket **word for word**, then, only if you found any:

```
## Already decided in the existing code
- <one plain fact> (path/to/file)
```

Include only rules the code settles today that affect this ticket. No suggestions, no guesses, no secrets or personal data. This stops the tool asking about things that are already settled.

Answers from earlier tickets are kept in `leftunsaid.decisions.md` in the project root. The tool reads that file itself: do not copy it into the ticket, and do not change it by hand unless the user asks.

## 3. Run it

Run in the background, because it takes a few minutes, and wait to be notified:

`leftunsaid .leftunsaid/tickets/<short-name>.md --json`

It prints JSON with `run` (the folder used in every later step), `report`, `questions`, and `earlierDecisions` (saved rules that settled part of this ticket). If it fails, show the error. Running the same command again continues from where it stopped.

## 4. Ask the user

Give one sentence with the number of open decisions and how many every version silently guessed the same way, and the path to the report. If `earlierDecisions` is not empty, list those rules briefly so the user can object to one that no longer holds. Then ask.

- Use the AskUserQuestion tool, up to 4 questions at a time, `high` and `medium` first. Use each question's text, with one option per entry in `options`: its `label`, and its `rule` as the description. Do not mark any option as recommended. If they ask what you think, tell them, and why.
- Ask questions with `conflictsWith` first. This ticket contradicts something decided earlier: show the earlier `rule` and the ticket's own words in `ticketSays`. A keeps the earlier decision, B changes it for good.
- When `sameGuess` is true, say so in the question, for example "(every version assumed the first option)".
- For `low` questions, list them briefly and ask once whether to go through them or leave them open.
- If you cannot ask interactively, print every question with its lettered options and **stop there**, asking the user to reply with `/leftunsaid:decide` and their answers, for example:
  `/leftunsaid:decide Q1=A, Q2=B, Q3=Keep access for 7 days`

## 5. Apply the answers

Invoke the `leftunsaid:decide` skill with the run folder and the answers. It writes the tightened ticket and the tests, and can prove that the gaps are closed.
