# Agent instructions

- To package or update an app, follow `docs/packaging.md`. It is the whole job.
- Never edit or patch upstream's source. Use build settings, aliases or a wrapper.
- Permissive licences only. Packages make no outside calls by themselves.
- Everything about an app lives in `apps/<name>/`. Changes to `scripts/` affect every app: rerun all of them.
- `index.json`, the README's app list and release tags are written by CI. Don't edit them.
- This repository is public. No secrets, personal details, private Holm source or private documents.
- Say what doesn't work as plainly as what does.
