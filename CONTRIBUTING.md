# Contributing to CXGRD

Thanks for wanting to help. 
cxgrd is an open-core TypeScript CLI for deterministic blast radius analysis and merge policy enforcement. This repo contains the open-source CLI (MIT). 
The hosted services (GitHub App, dashboard, billing) are a part of [cxgrd-com](https://github.com/cxgrd/cxgrd-com) repository.

## Ways to contribute

- Report bugs
- Suggest features or improvements
- Improve docs and examples
- Fix bugs or add features (open an issue first for anything non-trivial)

## Reporting bugs

Open a GitHub issue and include:

- CXGRD version (`cxgrd --version`), Node version, and OS
- The command you ran and the full output (use `--json` where supported)
- What you expected vs. what happened
- A minimal repo or file structure that reproduces it, if possible

**Security issues:** do not open a public issue. Email hello@cxgrd.com with details.

## Suggesting features

Open an issue describing the problem first, not just the solution. A core principle of CXGRD is that blast radius analysis stays deterministic: LLMs may enrich output, but must never decide what is affected. Proposals that break this are unlikely to be accepted.

## Development setup

```bash
git clone https://github.com/cxgrd/cli.git
cd cli
npm install
npm run build
npm test
```

Requirements: Node.js 18+ (update to match `engines` in package.json). Windows, macOS, and Linux are all supported.

## Making changes

1. Fork the repo and create a branch from `main`: `git checkout -b fix/short-description`
2. Make your change, keeping it focused. One concern per PR.
4. Run `npm run lint` and `npm test` locally.
5. If you change CLI output, update docs and keep `--json` output backward compatible (note: `--json` is supported on `scan`, `input`, and `check`).
6. Open a pull request using the PR template.

## Commit messages

Use clear, imperative messages. Conventional Commits are welcome (`fix:`, `feat:`, `docs:`, `test:`, `chore:`).

## Pull request checklist

- [ ] Linked to an issue (for non-trivial changes)
- [ ] Tests added or updated
- [ ] Lint and tests pass locally
- [ ] Docs updated if behavior changed
- [ ] No unrelated changes

## Review process

The maintainer (It's only me, right now) will review as soon as possible, usually within a few days. We may ask for changes or decline PRs that don't fit the project direction; this is not personal, so please open an issue first to avoid wasted effort.

## License

By contributing, you agree that your contributions will be licensed under the MIT, the same license as this project.

## Code of conduct

Be respectful and constructive. Harassment or hostile behavior isn't tolerated.