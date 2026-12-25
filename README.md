<table align="center">
  <tr>
    <td><img src="https://www.cxgrd.com/cxgrdlogo.png" width="88" alt="CXGRD logo" /></td>
    <td><h1> CXGRD </h1></td>
  </tr>
</table>

<p align="center">
  <img alt="License" src="https://img.shields.io/badge/License-MIT%20-4f5d75?style=flat-square" />
  <img alt="Release" src="https://img.shields.io/badge/release-v1.3.0-8b5cf6?style=flat-square" />
</p>

<h1 align="center">Architectural Guardrail for AI-native development</h1>

<p align="center">CXGRD maps blast radius across your codebase, so AI tools know what they will break - before they write a line</p>

<div align="center">
  <img src=".github/profile/assets/example-flow.png" width="500" alt="example workflow"/>
</div>

**CXGRD** scans your project, builds a dependency graph, and gives AI assistants the architectural context they need to make safer changes.

- **Tell you exactly what will break** before a change lands.
- **Enrich AI prompts** with project structure, dependencies, and blast-radius analysis.
- **Validate architecture** with circular dependency checks, orphan detection, and compiler-backed validation.
- **Enforce merge policies** in GitHub Actions to protect your team from risky changes.

---

### Typical workflow

```bash
# 1. Install
npm install -g cxgrd

# 2. Authenticate
cxgrd auth login
# Required for Pro, Team, and Enterprise plans

# 3. Scan your project
cxgrd scan

# 4. Check blast radius before a change
cxgrd input "extract UserService into a separate module"

# 5. Generate an enriched prompt for your AI
cxgrd prompt "extract UserService into a separate module"

# 6. Validate the result
cxgrd check
```

### See it in action

[![CXGRD Demo]](https://github.com/user-attachments/assets/7ea3ff22-d187-4166-9a84-1395bf7a625a)

---

### Core commands

- `cxgrd scan` → writes .cg/ from scratch or diffs it
- `cxgrd input` → reads graph + architecture + history, writes to history.json
- `cxgrd prompt` → builds a deterministic coding prompt from the request and blast-radius results
- `cxgrd check` → reads graph + compiler output, writes result to history.json
- Compiler checks cover TypeScript, JavaScript syntax (`node --check`), Python, Rust, and Java (`javac`).
- `cxgrd check --changed --base origin/main --head HEAD` → checks files changed from the merge base
- `cxgrd check --ci` → waits for the team API to confirm a GitHub commit status; reporting failures fail the command
- `cxgrd auth login` → log in for Pro, Team, and Enterprise users
- `cxgrd doctor` → verifies toolchain readiness before strict checks
- `cxgrd watch` → monitors dependency changes in real time
- `cxgrd init-hooks` → installs pre-commit checks automatically

### JSON output for automation

`cxgrd scan --json`, `cxgrd input --json`, and `cxgrd check --json` emit versioned JSON on stdout.
Their version 1 JSON Schemas are published in the npm package under `schemas/`:

- `schemas/scan-output.v1.schema.json`
- `schemas/input-output.v1.schema.json`
- `schemas/check-output.v1.schema.json`

Successful outputs retain each command's result fields and include `schemaVersion: 1`.
Errors use `{ "schemaVersion": 1, "error": "...", "code": "..." }`. JSON mode reserves
stdout for that single JSON document; human-readable output remains the default.

---

For more information, visit the [official website](https://www.cxgrd.com) or read the docs [here](https://docs.cxgrd.com).

[Report Bug](https://github.com/cxgrd/cli/issues/new/choose) · [Request Feature](https://github.com/cxgrd/cli/issues/new/choose)

### Contributing
If you wish to contribute, read CONTRIBUTING.md