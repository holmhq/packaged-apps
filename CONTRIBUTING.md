# Contributing

Thank you for helping. The most useful thing you can do is package an app you already like.

## Package an app

The quickest way is to give this to a coding agent:

> Package **[app]** from **github.com/[owner]/[repo]** for Holm. Run `git clone --no-tags https://github.com/holmhq/packaged-apps`, follow docs/packaging.md, and show me the result before opening a pull request.

By hand, [docs/packaging.md](docs/packaging.md) is the same path. Either way, try the app yourself before you send it.

A pull request should:

- hold one app, in its own `apps/<name>/` folder;
- pass `node scripts/check.mjs <name>` and `node scripts/try.mjs <name>`;
- say plainly what doesn't work.

CI builds it from scratch and uses it in a browser. A maintainer reads the recipe, tries the app and merges it. It is then published under its own tag.

## What we take

- Apps people already know and use, under a permissive licence (MIT, Apache-2.0, BSD, ISC and similar).
- Apps that keep people's data on their own server. Nothing may call another server unless a person asks it to.
- Names and logos as upstream uses them, with credit. A package is ours; the app is theirs. If a project asks us to change or remove its package, we will.

## Not ready to build one?

[Ask for an app](https://github.com/holmhq/packaged-apps/issues/new?template=app-request.yml), or tell us what broke. Reports from people using these apps at work help most.

By contributing, you agree that your work here is under this repository's MIT licence.
