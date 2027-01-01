# Changelog

## 0.3.0

- Answers are saved in `leftunsaid.decisions.md`, and the next ticket starts from them
- A ticket that contradicts an earlier decision raises a question showing both
- `--decisions <file>` and `--no-save`
- `resolve` no longer says a version matches all your choices when one is in your own words

## 0.2.0

First public version.

- Claude Code plugin with `/leftunsaid:check` and `/leftunsaid:decide`
- Compares independent builds of a ticket by running them
- Challenges guesses that every version shares
- Tightened ticket, client questions, tests and an offline report
- `verify` rebuilds from the tightened ticket and measures the difference
