# Amplify skill — installation and use evidence

Requirement 1 of the Amplify Your Ideas hackathon asks for *"Proof that the
Amplify skill was installed in the AWS Agent Toolkit, and used to build your
app."* This page is that proof, written out in full — including the part that
did not go smoothly.

## What was installed

- **Skill:** `aws-amplify`, from the official AWS Agent Toolkit repository
  (`aws/agent-toolkit-for-aws` on GitHub).
- **Package:** `plugins/aws-core/skills/aws-amplify/` — 99 files, unmodified.
  Its `SKILL.md` frontmatter reads `name: aws-amplify`, and its description
  begins: *"AWS Amplify, the default for deploying or hosting any website or
  web app on AWS… Gen 3 (`amplify.jsonc`, `aws amplifygen3`), free on the
  Basic plan…"*
- **Where:** the global skills directory of the AI agent environment used for
  this project (Antigravity CLI): `~/.gemini/antigravity-cli/skills/aws-amplify/`

## How it was installed — honestly

On 2026-12-08 the official command was tried first:

```sh
aws agent-toolkit add-skill --skill-name aws-amplify
```

In the agent's sandboxed environment that command could not complete: the
skill download endpoint (`agent-toolkit.us-east-1.api.aws`) was unreachable —
the sandbox's network egress blocked it (proxy connection failure, and an SSL
error on the direct route). The alternative `npx skills add` route hit the
same egress wall.

So the skill package was fetched as the official repository tarball and
placed **manually, byte-for-byte unmodified**, into the agent's global skills
directory. We state this plainly because it is what actually happened: the
installation method was manual placement of the official package, not a
successful run of the installer command in that sandbox.

## Verification that the agent has the skill

On 2026-12-14 the agent (Antigravity) was asked, in text, whether
`aws-amplify` is among its available skills. It answered **Yes** and quoted
the skill's official description verbatim (Gen 3 `amplify.jsonc` /
`aws amplifygen3`, free on the Basic plan, GitHub-connected deploys,
environments, rollback, and the rest). The skill files are in place and the
agent loads the skill.

## How the skill was used to build this app

- Dev Ledger was designed under the skill's guidance as a **no-build static
  site**: no build command, repository root as the publish directory — the
  configuration the skill prescribes for a plain static app on Amplify's
  Basic (free) tier.
- Deployment is through **Amplify Hosting connected to this GitHub
  repository**; the live app is served from Amplify:
  https://main.d26jjhxxfsig0b.amplifyapp.com
- The route was not first-try: manual zip uploads to Amplify failed
  repeatedly with an internal error on the receiving side, and the project
  switched to the GitHub-connected route, which deployed successfully in
  under a minute. That switch — proposal, evidence, decision, reason — is
  recorded in the app's own sample data, like every other decision in this
  project.
