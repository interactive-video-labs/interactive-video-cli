# Security Policy

## Supported Versions

Security fixes are provided for the latest published release of
`@interactive-video-labs/cli` and the current `main` branch. Older releases
may receive fixes when maintainers determine that an issue is severe or
otherwise appropriate for backporting.

| Version | Supported | 
| ----- | ----- | 
| Latest published npm release | Yes | 
| `main` branch | Yes | 
| Older releases | No, except by maintainer discretion | 

## Reporting a Vulnerability

Please report suspected vulnerabilities privately through GitHub:

1. Open the [security advisory form](https://github.com/interactive-video-labs/interactive-video-cli/security/advisories/new).

2. Describe the affected component and version, reproduction steps, potential
   impact, and any proof of concept or suggested remediation.

3. Do not include credentials, personal data, access tokens, signed media URLs,
   or live service data in a public issue or report.

If private vulnerability reporting is unavailable, open a minimal GitHub issue
without sensitive details and note that you need a private channel. Do not
publish a full proof of concept or exploit before maintainers coordinate a
disclosure.

Reports are reviewed as time permits. We will acknowledge credible reports,
confirm whether the issue is accepted, and work with the reporter on an
appropriate fix and disclosure timeline. Timelines may vary based on severity,
reproducer quality, and maintainer availability.

Please allow maintainers to investigate and release a fix before public
disclosure. We will credit reporters who want to be acknowledged, unless they
prefer to remain anonymous.

## Security Considerations

This package is a Node.js command-line interface (`ivlabs`) for scaffolding
projects, validating bundles and graphs, syncing with backends, and monitoring
live rooms. Users and teams integrating it remain responsible for securing
their credentials, APIs, WebSocket endpoints, and scaffolded templates.

* Never commit API keys, bearer tokens, or `.npmrc` auth secrets into
  repositories or scaffolded project directories.

* Prefer environment variables or short-lived, scoped tokens over hardcoded
  credentials in `ivlabs.config.json` or CLI flags.

* Treat external lesson bundles, debugger exports, and WebSocket room events
  as untrusted input and validate them before consumption.

* Review scaffolded templates, `package.json` entries, and package-manager
  build-script approvals (such as `pnpm approve-builds`) before installing
  dependencies in sensitive environments.

* Use TLS (`https://` and `wss://`) and server-side authorization for remote
  sync, replay, and telemetry endpoints.

## Out of Scope

The following reports are not considered vulnerabilities by themselves unless
they demonstrate a security impact in this project:

* Attacks that require physical access to an unlocked local workstation.

* Information visible in local config files, CLI arguments, or terminal output
  already controlled by the user.

* Package-manager or OS-level build-script policies when a user explicitly
  opts into running untrusted scripts.

* Vulnerabilities only in third-party dependencies, without a demonstrated
  impact in this package.

* Denial-of-service findings that require local shell access or rely on
  unrealistic resource assumptions.

## Safe Testing

Do not test vulnerabilities against systems, registries, or accounts you do not
own or have explicit permission to test. Minimize test data, avoid modifying
production content, and stop testing if it could affect availability or
privacy.