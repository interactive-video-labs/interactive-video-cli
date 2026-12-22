<p align="center">
  <a href="https://interactive-video-labs.github.io/">
    <img src="https://cdn.jsdelivr.net/gh/interactive-video-labs/interactive-video-labs-assets@main/brand/logo.svg" alt="Interactive Video Labs Logo" width="96" />
  </a>
</p>

<h1 align="center">@interactive-video-labs/cli (<code>ivlabs</code>)</h1>

<p align="center">
  CLI for <strong>Interactive Video Labs</strong> — project scaffolding, template interpolation, dependency installation, graph validation &amp; simulation, bundle hygiene, backend sync, and live telemetry.
  <br />
  <a href="https://interactive-video-labs.github.io/">Hub</a> ·
  <a href="https://github.com/interactive-video-labs">Org</a> ·
  <a href="https://www.npmjs.com/package/@interactive-video-labs/cli">npm</a> ·
  <a href="https://github.com/interactive-video-labs/interactive-video-cli/issues">Issues</a>
</p>

---

## Overview

`ivlabs` supersedes the archived `ivlabs-create` scaffolder with a unified TypeScript CLI (`src/index.ts`) built on Commander and Zod. It supports interactive arrow-key prompts (`askChoice` / `askConfirm`), non-interactive/JSON automation, Windows-safe package manager execution (`npm`, `pnpm`, `yarn`), and `pnpm` build-script approval handling.

## Features

* **Scaffolding & migration:** `init` with template materialization (`{{coreVersion}}`, wrapper/backend templates), deprecated `create` alias, and `migrate` to upgrade legacy configs into `ivlabs.config.json`.
* **Automated installs:** `--install`, `--pm <npm|pnpm|yarn>`, and `--dry-run-install` backed by `runPackageInstall`, Windows shim/shell handling, and `pnpm approve-builds` support for `ERR_PNPM_IGNORED_BUILDS`.
* **Graph validation & simulation:** `graph validate` (segments, cues, reachability, target checks, `--strict`) and `graph simulate` (scripted or interactive walks with `--json`).
* **Bundle hygiene & diffing:** `bundle pack` (Zod validation via `src/schema/lessonBundle.ts`, stripping editor-only metadata) and `bundle diff` across segments, cues, and locales.
* **Backend sync & replay:** `sync check`, `sync transition`, `sync session`, and `sync replay` using profile resolution and `BackendHttpClient`.
* **Live telemetry & diagnostics:** `watch room` (WebSocket live-sync monitor with NDJSON output), `watch debugger`, and `doctor` (`--strict`, `--json`).

## Installation

### Global / Local CLI

```bash
pnpm add -g @interactive-video-labs/cli
ivlabs --help
```

### From Source

```bash
pnpm install
pnpm run typecheck
pnpm run build
node ./dist/index.js --help
```

## `ivlabs init` Usage

Interactive wizard (uses arrow-key selection for wrappers, backends, confirmations, and package managers):

```bash
ivlabs init
```

Non-interactive / CI with install & dry-run JSON output:

```bash
node ./dist/index.js init ./my-app -w react -b fastapi -y --install --pm pnpm --dry-run-install --json
```

| Flag | Description |
| :--- | :--- |
| `-w, --wrapper <type>` | Frontend wrapper (`react`, `vue`, `angular`, `svelte`) |
| `-b, --backend <type>` | Backend adapter (`none`, `fastapi`, `flask`) |
| `--backend-url <url>` | Initial backend base URL |
| `--install` | Install dependencies after scaffolding |
| `--pm <manager>` | Package manager (`npm`, `pnpm`, `yarn`) |
| `--dry-run-install` | Print install command without executing |
| `-y, --yes` | Use non-interactive defaults |
| `--no-interactive` | Disable interactive prompts |
| `--json` | Emit machine-readable JSON |

## Configuration (`ivlabs.config.json`)

Global flags (`--json`, `--config <path>`, `--profile <name>`) layer over `ivlabs.config.json` and environment overrides (`IVLABS_BACKEND_URL`, `IVLABS_BACKEND_ADAPTER`, `IVLABS_BACKEND_TOKEN`).

```json
{
  "$schema": "./ivlabs.schema.json",
  "wrapper": "react",
  "backend": "fastapi",
  "corePackage": "@interactive-video-labs/core",
  "defaultProfile": "local",
  "profiles": {
    "local": {
      "baseUrl": "http://localhost:8000",
      "adapter": "fastapi",
      "timeoutMs": 10000
    }
  }
}
```

## Common Commands

```bash
# Scaffold or migrate
ivlabs init my-lesson --wrapper react --backend fastapi
ivlabs migrate --dry-run

# Validate & simulate branching graphs
ivlabs graph validate ./bundle.json --strict
ivlabs graph simulate ./bundle.json --choice 0 seg-ending --json

# Sanitize & compare bundles
ivlabs bundle pack ./editor-state.json --out ./dist/bundle.clean.json
ivlabs bundle diff ./bundle-a.json ./bundle-b.json

# Verify backend sync & replay decisions
ivlabs sync check --profile local
ivlabs sync transition --from seg-1 --choice opt-a --allowed opt-a opt-b
ivlabs sync replay ./decisions.json --dry-run

# Watch a live room or inspect debugger exports
ivlabs watch room --url ws://localhost:8000/ws --room room-1 --out ./live.ndjson
ivlabs watch debugger ./player-debug.json

# Run diagnostics
ivlabs doctor --backend-url http://localhost:8000 --strict
```

## Project Layout

```text
interactive-video-cli/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts
│   ├── adapters/
│   │   ├── backendHttp.ts
│   │   └── wsMonitor.ts
│   ├── commands/
│   │   ├── bundle.ts
│   │   ├── create.ts
│   │   ├── doctor.ts
│   │   ├── graph.ts
│   │   ├── init.ts
│   │   ├── migrate.ts
│   │   ├── sync.ts
│   │   └── watch.ts
│   ├── config/
│   │   └── ivlabsConfig.ts
│   ├── schema/
│   │   └── lessonBundle.ts
│   └── utils/
│       ├── packageManager.ts
│       └── prompts.ts
└── templates/
    ├── wrappers/
    └── backends/
```

## Publishing & Auth Notes

* **Local / tarball testing:** Run `pnpm run typecheck && pnpm run build`, `pnpm pack`, and install the generated `.tgz` globally before publishing.
* **npm publish:** Ensure the `@interactive-video-labs` scope exists and you are authenticated (`npm whoami` or `NPM_CONFIG_//registry.npmjs.org/:_authToken`), then run `pnpm publish --access public --no-git-checks` (omit `--provenance` outside supported OIDC CI runners).

## Ecosystem

* **Core & Wrappers:** `@interactive-video-labs/core`, `@interactive-video-labs/react`, `@interactive-video-labs/vue`, `@interactive-video-labs/angular`, `@interactive-video-labs/svelte`
* **Backends:** `interactive-video-labs-fastapi`, `interactive-video-labs-flask`, `interactive-video-labs-core` (PyPI)
* **Legacy Archive:** `ivlabs-create` is superseded by `ivlabs init` and `ivlabs migrate`

## License

MIT (verify against your repository `LICENSE` file before release).