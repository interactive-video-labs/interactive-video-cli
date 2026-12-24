# @interactive-video-labs/cli



<p align="center">
  <img src="https://interactive-video-labs.github.io/img/logo.svg" width="200px" alt="Interactive Video Labs Logo" />
</p>
<p align="center">
  <img src="https://img.shields.io/npm/v/@interactive-video-labs/cli" alt="NPM Version" />
  <img src="https://img.shields.io/npm/l/@interactive-video-labs/cli" alt="NPM License" />
  <img src="https://img.shields.io/npm/d18m/@interactive-video-labs/cli?style=flat-square" alt="NPM Downloads" />
  <a href="https://github.com/interactive-video-labs/interactive-video-cli/actions">
    <img src="https://github.com/interactive-video-labs/interactive-video-cli/actions/workflows/publish.yml/badge.svg" alt="Build Status" />
  </a>
  <a href="CODE_OF_CONDUCT.md">
    <img src="https://img.shields.io/badge/code_of_conduct-enforced-blue.svg" alt="Code of Conduct Enforced" />
  </a>
  <a href="SECURITY.md">
    <img src="https://img.shields.io/badge/security-policy-blue.svg" alt="Security Policy" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-cli/stargazers">
    <img src="https://img.shields.io/github/stars/interactive-video-labs/interactive-video-cli?style=social" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-cli/issues">
    <img src="https://img.shields.io/github/issues/interactive-video-labs/interactive-video-cli" alt="Open Issues" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-cli/commits">
    <img src="https://img.shields.io/github/last-commit/interactive-video-labs/interactive-video-cli" alt="Last Commit" />
  </a>
</p>

[![Architecture diagram](https://gitdiagram.com/diagram-badge.svg)](https://gitdiagram.com/interactive-video-labs/interactive-video-cli?utm_source=readme&utm_medium=badge)

Welcome to `@interactive-video-labs/cli` (`ivlabs`) — the official command-line interface for Interactive Video Labs, superseding the archived `ivlabs-create` scaffolder.

It provides project scaffolding, template interpolation, dependency installation, cue/graph validation, bundle hygiene, backend sync, and live telemetry from a single TypeScript CLI.

---

## Features

- **Project Scaffolding**: Interactive arrow-key wizard and non-interactive `ivlabs init` with template interpolation (`{{coreVersion}}`) and legacy config migration (`ivlabs migrate`).
- **Package Manager Integration**: Automated dependency installs across `pnpm`, `npm`, and `yarn`, including Windows shim handling and `pnpm approve-builds` support.
- **Graph Validation & Simulation**: Validate segment/cue reachability (`graph validate`) and walk branching flows (`graph simulate`).
- **Bundle Hygiene**: Schema-validated packing (`bundle pack`) and structural diffing (`bundle diff`).
- **Backend Sync & Live Telemetry**: Verify sync endpoints, replay decisions (`sync`), monitor live WebSocket rooms (`watch`), and run environment checks (`doctor`).

## Installation

Install globally or run locally from source:

```bash
# With pnpm
pnpm add -g @interactive-video-labs/cli

# With npm
npm install -g @interactive-video-labs/cli

# With yarn
yarn global add @interactive-video-labs/cli
```

## Basic Usage

Run the interactive project initializer:

```bash
ivlabs init
```

Or run non-interactively with flags:

```bash
ivlabs init ./my-app -w react -b fastapi -y --install --pm pnpm
```

### Dry-run installs and JSON output

Use `--dry-run-install` and `--json` for CI checks and scripted scaffolding without executing a package manager:

```bash
ivlabs init ./my-app -w react -b none -y --install --pm pnpm --dry-run-install --json
```

### Graph validation and bundle workflows

```bash
ivlabs graph validate ./bundle.json --strict
ivlabs graph simulate ./bundle.json --choice 0 seg-ending --json
ivlabs bundle pack ./editor-state.json --out ./dist/bundle.clean.json
ivlabs bundle diff ./bundle-a.json ./bundle-b.json
```

## CLI Reference

### `ivlabs init` Options

| Flag | Type | Default | Description |
| --- | --- | --- | --- |
| `-w, --wrapper <type>` | `string` | — | Frontend wrapper (`react`, `vue`, `angular`, `svelte`). |
| `-b, --backend <type>` | `string` | — | Backend adapter (`none`, `fastapi`, `flask`). |
| `--backend-url <url>` | `string` | `http://localhost:8000` | Initial backend base URL. |
| `--install` | `boolean` | `false` | Install dependencies after scaffolding. |
| `--pm <manager>` | `string` | auto | Package manager (`npm`, `pnpm`, `yarn`). |
| `--python-install` | `boolean` | prompt / `false` with `--yes` | Install backend Python dependencies into `server/.venv`. |
| `--py-tool <tool>` | `string` | inferred / pip for generated `pyproject.toml` | Python installer (`uv`, `pip`, `poetry`). |
| `--dry-run-install` | `boolean` | `false` | Print the install command without executing it. |
| `-y, --yes` | `boolean` | `false` | Use non-interactive defaults. |
| `--no-interactive` | `boolean` | `false` | Disable interactive prompts. |
| `--json` | `boolean` | `false` | Emit machine-readable JSON output. |

### Command Groups

- `ivlabs init [dir]` — Scaffold a project with templates and optional dependency installation.
- `ivlabs migrate` — Migrate legacy configuration files into `ivlabs.config.json`.
- `ivlabs graph validate` / `simulate` — Validate branching graphs and simulate cue/choice paths.
- `ivlabs bundle pack` / `diff` — Validate, sanitize, and compare lesson bundles.
- `ivlabs sync check` / `transition` / `session` / `replay` — Check backend sync routes and replay decisions.
- `ivlabs watch room` / `debugger` — Stream live WebSocket room events and inspect debugger exports.
- `ivlabs doctor` — Run local project and backend connectivity diagnostics.

---

## 🧑‍💻 For Developers

For detailed development setup, project structure, testing, build, and publishing instructions, please refer to our **Developer Guide** (`DEVELOPER.md`).

```bash
pnpm install
pnpm run typecheck
pnpm run build
pnpm test
```

---

## Contributing

Contributions are welcome! Please read our [Contributing Guidelines](CONTRIBUTING.md) to get started.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
