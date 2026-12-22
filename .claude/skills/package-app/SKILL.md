---
name: package-app
description: Package an open-source app for Holm in this repository, or update one that is here. Use when asked to package, port, add, wrap or update an app, or when given a GitHub repository to run on Holm.
---

Follow [`docs/packaging.md`](../../../docs/packaging.md) from the top. It is the whole job.

- Decide first whether the app fits (step 1). If it doesn't, say why and stop: that is a good result.
- Never edit upstream's source, and never weaken a test to make it pass.
- You are done when `node scripts/check.mjs <app>` and `node scripts/try.mjs <app>` both pass, and you have looked at the app yourself in a screenshot.
- Report what works, what you left out, and anything that behaves differently from upstream.
- Open a pull request only if the person asked for one.
