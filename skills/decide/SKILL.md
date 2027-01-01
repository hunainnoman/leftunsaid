---
name: decide
description: Apply the user's answers to the open questions from a leftunsaid check. Writes the tightened ticket and tests, and can prove the gaps are closed. Use when the user answers questions such as "Q1=A, Q2=B" after a leftunsaid check, or returns with a client's answers.
argument-hint: "Q1=A, Q2=B, Q3=your own rule"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js" *), PowerShell(node "${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js" *)
---

# Apply decisions to a checked ticket

Given: $ARGUMENTS

The tool is a command: `node "${CLAUDE_PLUGIN_ROOT}/bin/leftunsaid.js"`. It is written as `leftunsaid` below; always run the full form, in Bash or PowerShell, from the project's root folder, as a single command with no `cd`, pipe or redirect. That exact form is already approved.

`<run>` is the folder of the check these answers belong to. Take it from the conversation. Otherwise look in `.leftunsaid/` for folders holding a `run.json`: use the only one, or ask which. `leftunsaid show "<run>" --json` prints its questions.

**The decisions belong to the user.** Use only answers they gave. If an answer is unclear or contradicts another, ask before going on. If no answers were given, show the questions with their lettered options and stop.

## 1. Apply the answers

Write `<run>/answers.json`, for example `{"Q1": "A", "Q2": "Keep access for 7 days"}`: the option's letter, or the user's own words. Leave out anything they did not answer. Then:

`leftunsaid resolve "<run>" --answers-file "<run>/answers.json" --json`

This also saves the answers in the project's `leftunsaid.decisions.md` (`savedTo`), which is read before the next ticket is checked. Tell the user, and suggest committing it. If they say the answers are provisional or should not be kept, add `--no-save`. Answering again later updates the same lines.

## 2. Offer to prove it

Answers can affect each other, so the generated tests are only dependable after this step. Offer it, noting that it rebuilds every version and takes another minute or two. If they agree, or already asked for it, run it in the background and wait to be notified:

`leftunsaid verify "<run>" --json`

Report `sameBehaviour` and `decisionsFollowed` before and after exactly as given. If something is still failing or different, say so. If `updatedTests` is not empty, mention which and why.

## 3. Hand over

Show the decisions and give the path of the tightened ticket. If the ticket came from a file or an issue, offer to update it, and do so only after a yes. Mention `interfaceAssumptions` that look doubtful for this project.

If the user then wants it built, build from the tightened ticket in the project's own style. The tests in `decisions.test.mjs` call a small `createSystem` adapter: write that adapter over the real code, or port the cases to the project's language and test framework. Answers in the user's own words, and answers to a conflict with an earlier decision, have no generated test, and a test listed in `updatedTests` may no longer cover its decision: write those tests yourself. Never change an expected value to make a test pass. If one looks wrong, ask.
