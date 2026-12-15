# Dev Ledger — AI & Human Build Journal

**Dev Ledger is a build journal that requires decisions to include reasons, making human–AI collaboration auditable.**

**Live app:** https://main.d26jjhxxfsig0b.amplifyapp.com
**Demo video (2:16):** https://www.youtube.com/watch?v=070qU21ATjE

[![Watch the demo video](https://img.youtube.com/vi/070qU21ATjE/hqdefault.jpg)](https://www.youtube.com/watch?v=070qU21ATjE)

**Try it in 30 seconds:** open the live app → press **Load sample** → open the **Story** tab. The sample is a real log: this hackathon project itself, recorded with the tool it describes.

**What it is:** A local-first decision ledger for projects built by humans and AI agents together. Every intent, proposal, decision — with its reason — and the evidence behind it is recorded in the order it happened, so a project's reasoning never gets lost in chat history.

**Who it is for:** Small teams and solo builders who work with AI assistants and need to answer, weeks later, "why did we build it this way — and who proposed what?"

## What you can do

- **Timeline** — browse every recorded intent, proposal, decision and piece of evidence, filterable by type and phase. Decision outcomes (adopted / rejected / deferred) and their reasons are visible at a glance.
- **Record** — add an entry in one of four types (intent, proposal, decision, evidence). A decision cannot be saved as adopted or rejected without a written reason — the ledger enforces the "why".
- **Project Story** — generate a deterministic Markdown narrative of the project from the recorded entries. Same records, same story, every time. Edit it inline and copy it out (for example, as the draft of a submission article).
- **Export / Import JSON** — take your data out at any time, with a schema version, and bring it back (or move it to another browser) with Import. Your entries live in your browser's local storage and never leave it unless you export them. The export/import pair is also the bridge an AI agent uses: it reads the JSON, and its proposals come back in the same format.

## Tech

Plain HTML / CSS / JavaScript (ES modules, hash routing). No build step, no backend, no external calls. Data is stored in `localStorage` with an in-memory fallback so recording never hard-fails.

The local-first design is deliberate: in human–AI collaboration the scarce resource is a trustworthy record of *why*, and that record should not depend on a server being up, an account, or a subscription. Hosting on Amplify gives the app a stable public URL and Git-connected deploys while the data itself stays in the reader's browser, at effectively zero running cost.

## How this was built with the Amplify skill

This project was developed with an AI agent (Muse) working in an environment that includes the AWS Amplify skill from the Agent Toolkit for AWS. The skill package (from the official `aws/agent-toolkit-for-aws` repository) was placed in the agent's global skills directory, and the app was designed to the skill's guidance for a static app on Amplify: no build command, repository root as the publish directory, deployed by connecting this repository to Amplify Hosting.

Full installation and verification evidence — including how the install actually went — is in [docs/skill-evidence.md](docs/skill-evidence.md).

The build journal inside the app (the sample data) is the project's real decision record: entering the competition, auditing the submission requirements, choosing this idea over five other candidates with three AI advisors, freezing a local-first architecture, and switching the deployment route mid-flight when the first route failed — all recorded there with their reasons.

## What could come next

Optional encrypted sync across devices, richer evidence attachments, and a read-only share link for a project's story. The core bet would stay the same: the record of *why* comes first.

## Running locally

Any static file server works, for example:

```sh
python3 -m http.server
```

then open `http://localhost:8000/`.

## License

MIT — see [LICENSE](LICENSE).
