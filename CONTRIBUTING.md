# Contributing

```bash
npm test                              # unit and end-to-end tests, no AI calls
claude plugin validate --strict .     # check the plugin
claude --plugin-dir .                 # try your copy in Claude Code
```

Two rules keep the results trustworthy:

- **AI proposes, running code decides.** A model may write scenarios and wording. Whether versions differ, and which version did what, must come from executing them.
- **No silent score changes.** Anything left out of a score has to be listed in the report.

If you change a prompt in `src/prompts.js`, run at least one ticket from `examples/tickets` with real models and say in the pull request what changed. If you change a command, update the skills in `skills/` too; a test checks that they agree.

Keep the version in `package.json` and `.claude-plugin/plugin.json` the same, and add a line to `CHANGELOG.md`.
