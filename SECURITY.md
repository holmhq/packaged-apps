# Security

Report a problem privately through [GitHub's security advisories](https://github.com/holmhq/packaged-apps/security/advisories/new). Please don't open a public issue.

- If the problem is in the app itself, tell the upstream project too. We'll move to their fixed release.
- Every recipe pins an exact upstream commit or file checksum. Holm checks each release's checksum when you install it. These are checksums, not signatures.
- Pull requests are built with a read-only token. Publishing is a separate job that never runs upstream's code.
