# Contributing

Thanks for helping improve **prisma-autoread**.

## Getting started

```bash
npm install
npx prisma generate      # required: the engine reads Prisma's DMMF
npm run build
```

## Tests

```bash
npm run test:unit          # pure logic, mocked DMMF
npm run test:integration   # full pipeline via supertest + mocked DMMF
npm run test:e2e           # against a real SQLite database (prisma db push + seed)
npm test                   # everything
```

- Unit and integration tests mock `@prisma/client`, so they don't need a database.
- e2e tests generate the client and reset a local SQLite `test.db` (removed on teardown).

## Documentation

The user documentation is in `docs/`, one folder per language (`en` is the source,
`es` is required) with the same pages in both. A change of the public API or of the query
syntax updates them in the same pull request.

## Architecture

Read [How it works](docs/en/concepts/how-it-works.md) first. The engine is layered:

```
Transport → InputAdapter → QuerySpec → QueryBuilder → Executor → OutputAdapter
```

Design principles, in priority order:

1. **Optimization first** — no dead code, O(1) metadata lookups, single-pass parsing,
   one `where` shared by list and count.
2. **SOLID** — one responsibility per class; the core is closed to modification and
   open to extension through registrable adapters.
3. **Backward compatibility** — the original engine is frozen under `src/legacy/` and
   reused as it is.
4. **Lean** — only what the current version uses ships.

Repository layout:

```
src/
├── index.ts        public surface
├── nest.ts         optional Nest surface
├── auto-read.ts    AutoReadEndpoint + createAutoRead
├── config/         options resolver, keywords, provider detection
├── core/           query builder, executor, operators, mask, guard, cache, dmmf/
├── input/          adapters, parsers/, shared control parsing
├── output/         adapters, serializer, link builder
├── routes/         list / count / aggregate / group-by and their registry
├── http/           endpoint controller and framework bindings
├── errors/         typed errors
├── legacy/         frozen original engine
└── types/          type declarations, imported with `import type`
```

The core depends on the adapter and route interfaces, never on concrete implementations.
It does not import `http`, `input` or `output`, and only `input/legacy.adapter` drives
`legacy`.

The diagrams are PlantUML files in [`docs/_assets/diagrams/`](docs/_assets/diagrams), each
next to its rendered SVG:
[context](docs/_assets/diagrams/context.svg), [use cases](docs/_assets/diagrams/use-cases.svg),
[domain model](docs/_assets/diagrams/domain-model.svg),
[containers](docs/_assets/diagrams/containers.svg),
[components](docs/_assets/diagrams/components.svg),
[deployment](docs/_assets/diagrams/deployment.svg),
[classes](docs/_assets/diagrams/classes.svg), [state](docs/_assets/diagrams/state.svg) and
the sequences. Render the SVG again after editing a source:

```bash
docker run --rm -i ghcr.io/plantuml/plantuml -tsvg -pipe < name.puml > name.svg
```

Guidelines:

- **Don't touch `src/legacy/`** — it is frozen for backward compatibility.
- Add a new **input protocol** or **output format** by implementing the adapter
  interface and registering it; the core stays untouched (open/closed).
- Keep every change covered by a test at the appropriate level.
- Match the surrounding code style; run `npm run build` (it type-checks via `tsup`/DTS).

## Pull requests

1. Branch from `main`.
2. Add tests and update `CHANGELOG.md` under an *Unreleased* heading.
3. Ensure `npm test` and `npm run build` pass.
4. Open the PR with a clear description of the change and its motivation.

## Releases

Versioning follows [SemVer](https://semver.org/). The public surface is
`createAutoRead`, its options, the exported types, and the client-facing query
grammar. Breaking any of those is a **major** bump.

Releases are automated: when a push to `main` passes the whole CI matrix and the version
in `package.json` has no matching tag, CI creates the tag and starts the release workflow.
After npm publishes, the workflow creates the GitHub Release with generated notes.

```bash
npm version <patch|minor|major> --no-git-tag-version   # never edit package.json by hand
git add package.json package-lock.json CHANGELOG.md
git commit -m "chore(release): vX.Y.Z"
```

Open a pull request with that commit; the release starts when it is merged.

`CHANGELOG.md` needs a section for the new version. Afterwards, check that the npm page
shows the version and its provenance badge.

Tags can also be pushed by hand: `release.yml` accepts `v*.*.*` tag pushes and manual
dispatches, and runs the test matrix itself before publishing a pushed tag.

### What the release validates

| Check | Why |
|---|---|
| Full CI matrix (Node 20/22/24, Express 4/5, Prisma 5/6/7) | Nothing ships untested |
| The tag matches the `package.json` version | `v1.0.1` must be version `1.0.1` |
| The version is valid semver and not already on npm | Fails early and clearly |
| `CHANGELOG.md` has an entry for it | Every release is documented |
| `dist/index.js`, `.mjs` and `.d.ts` exist | The build produced something |
| The package imports as CommonJS and ES modules | `createAutoRead` is reachable both ways |
| The tarball has no `src/`, `tests/`, `docs/` or `examples/` | Only `dist` ships |

It publishes with `--provenance`.

### Authentication: trusted publishing (OIDC)

No npm token exists. On npmjs.com, under the package **Settings → Trusted publishers**, a
GitHub Actions publisher is set with organization `didactika`, repository
`prisma-autoread`, workflow `release.yml`, environment `npm` and the action
**npm publish**. Do not create an `NPM_TOKEN` secret. Trusted publishing needs Node 22.14
and npm 11.5.1 or newer, which the release job installs.

The publish job declares `environment: npm`: add a required reviewer to that environment
if a person should approve each publication.

### Dry run and manual publish

`Actions → Release → Run workflow → dry_run: true` runs every check and
`npm publish --dry-run`.

As a fallback, `npm login`, `npm run build` and `npm publish --access public`;
`prepublishOnly` runs the unit and integration suites first.
