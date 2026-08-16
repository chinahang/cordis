# Cordis - Agent Guide

A Meta-Framework of Spatiotemporal Composability. **API is unstable.**

## Repository Structure

Monorepo with 9 packages under `packages/`. Core dependency: `cordis` (packages/core). Other packages may depend on it.

## Quick Reference

| Task | Command |
|------|---------|
| Lint | `yarn lint` |
| Build core only | `yarn build core` |
| Build all | `yarn build` |
| Test | `yarn test` |
| Test with coverage | `yarn test:json` |

## Build Order

**`yarn build core` must run before `yarn build`** - other packages depend on core.

CI enforces this: lint → build core → build all → test.

## Package Manager

Yarn 4.14.1 via corepack. Install: `corepack enable && yarn --no-immutable`.

## Testing

- Vitest with `forks` pool
- Tests: `packages/*/tests/*.spec.ts`
- Run single test: `yarn test path/to/file.spec.ts`
- Coverage: `yarn test:json` (JSON reporter)

## Code Style

- TypeScript strict mode (`noImplicitAny: false`)
- 2-space indent, LF line endings, UTF-8
- ESM only (`"type": "module"`)
- ESLint via `@cordisjs/eslint-config`
