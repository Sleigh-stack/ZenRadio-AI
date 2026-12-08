# Security policy

## Supported versions

ZenRadio AI is developed on the `main` branch. Only the latest commit receives fixes.

## Reporting a vulnerability

Please **do not** open a public issue for a security problem. Report it privately through
[GitHub Security Advisories](../../security/advisories/new) for this repository, or contact the maintainer
through the profile at <https://github.com/Sleigh-stack>.

Include:

- what the issue is and which part of the app it affects,
- steps to reproduce,
- the browser and version you observed it in,
- any suggested fix.

You can expect an acknowledgement within a few days and a coordinated disclosure once a fix is available.

## Threat model

This is a static client-side application. There is no server, no database and no user account system, so
the interesting surface is deliberately narrow:

| Area | Considered |
|---|---|
| Third-party radio streams | Streams are loaded by the browser via `hls.js`; a malicious stream is treated as untrusted audio, never evaluated as script |
| Provider responses | Directory, artwork and now-playing responses are treated as untrusted data and rendered as text/URLs, not HTML |
| Local storage | Only user preferences and library state are stored; no tokens, no credentials |
| Supply chain | Dependencies are pinned by `package-lock.json`; CI installs from the lockfile |

## Never commit

- API keys, tokens or credentials of any kind.
- Personal data belonging to anyone else.
- Captured audio or images you do not have the right to redistribute.
