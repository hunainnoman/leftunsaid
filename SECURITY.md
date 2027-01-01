# Security

leftunsaid runs code written by AI models. Each version runs in a separate Node process with no file, child process or worker permissions, an empty environment, a memory limit and a time limit, inside a context that holds no Node objects. The network is blocked only by that inner context, because Node 22 and 24 have no network permission.

This protects well against accidents. It is not a guarantee against code designed to escape, so don't run tickets from people you don't trust.

Your ticket, your saved decisions, and the short notes Claude takes from your code are sent to the AI models you use. Email addresses in model output are redacted before anything is saved. Runs are stored in `.leftunsaid/`, which is ignored by git. Answers are saved in `leftunsaid.decisions.md`, which is meant to be committed, so keep secrets and personal data out of them.

Please report vulnerabilities privately through GitHub's "Report a vulnerability" button, not in a public issue.
