# Dev Ledger — AI & Human Build Journal

**What it is:** A local-first decision ledger for projects built by humans and AI agents together. Every intent, proposal, decision — with its reason — and the evidence behind it is recorded in the order it happened, so a project's reasoning never gets lost in chat history.

**Who it is for:** Small teams and solo builders who work with AI assistants and need to answer, weeks later, "why did we build it this way — and who proposed what?"

**Live URL:** https://main.d26jjhxxfsig0b.amplifyapp.com
**Demo video:** (added after recording)

## What you can do

- **Timeline** — browse every recorded intent, proposal, decision and piece of evidence, filterable by type and phase. Decision outcomes (adopted / rejected / deferred) and their reasons are visible at a glance.
- **Record** — add an entry in one of four types (intent, proposal, decision, evidence). A decision cannot be saved as adopted or rejected without a written reason — the ledger enforces the "why".
- **Project Story** — generate a deterministic Markdown narrative of the project from the recorded entries. Same records, same story, every time. Edit it inline and copy it out (for example, as the draft of a submission article).
- **Export JSON** — take your data out at any time, with a schema version. Your entries live in your browser's local storage and never leave it unless you export them.

Open the app and press **Load sample** to see it filled with a real log: this hackathon project's own build journal, recorded with the tool it describes (dogfooding). The sample can be reset at any time.

## Tech

Plain HTML / CSS / JavaScript (ES modules, hash routing). No build step, no backend, no external calls. Data is stored in `localStorage` with an in-memory fallback so recording never hard-fails.

## How this was built with the Amplify skill

This project was developed with an AI agent (Muse) whose environment includes the AWS Amplify skill from the Agent Toolkit for AWS. The skill guided the deployment path: the app is a dependency-free static site designed to be hosted on AWS Amplify exactly as it sits in this repository — no build command, repository root as the publish directory. Deployment is performed by connecting this repository to Amplify Hosting; the live URL above is served from Amplify.

The build journal inside the app (the sample data) is the project's real decision record: entering the competition, auditing the submission requirements, choosing this idea over five other candidates with three AI advisors, and freezing a local-first architecture are all recorded there with their reasons.

## Running locally

Any static file server works, for example:

```sh
python3 -m http.server
```

then open `http://localhost:8000/`.

## License

MIT — see [LICENSE](LICENSE).
