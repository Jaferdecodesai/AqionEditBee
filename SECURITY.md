# Security policy

## Reporting a vulnerability

Email jaferm@aqionlabs.com. Please do not open a public GitHub issue for a
security report.

Include what you can of the following:

- A short description of the issue and the impact you see
- The file, endpoint, or commit involved
- Steps to reproduce, without including live credentials, tokens, or personal data
- Whether the issue is in the current `master` tree

You will get an acknowledgement at that address. Please give the maintainer time
to investigate and ship a fix before any public write-up.

## Supported versions

| Version | Supported |
| --- | --- |
| 0.0.1 (`master`) | Yes |

This repository has a single published line of development. Fixes land on `master`.

## What to keep off the issue tracker

The backend can store optional API keys in `AQIONVIDEOBEEAI_STORAGE/settings.json` and
Google OAuth tokens on disk. Those files are gitignored. If you find a real
credential, private key, or token in a commit or in a tracked file, report it
privately to the address above and treat the value as compromised.
