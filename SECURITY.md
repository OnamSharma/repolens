# Security Policy

## Supported versions

RepoLens is pre-1.0. Security fixes are applied to the latest `0.x` release.

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |

## Reporting a vulnerability

Please **do not open a public issue** for security vulnerabilities.

Instead, use GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
("Report a vulnerability" under the repository's **Security** tab), or email the
maintainer directly.

We aim to acknowledge reports within 72 hours and to ship a fix or mitigation as
quickly as the severity warrants. Please give us a reasonable window to remediate
before any public disclosure.

## Scope

RepoLens runs locally and is deterministic-first — it does not transmit your
source code anywhere unless you explicitly configure a cloud AI provider. When a
cloud provider key is set, only small, retrieved snippets are sent to that
provider to synthesise answers. The offline default sends nothing.
