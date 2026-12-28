# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.4] - 2026-12-28

### Fixed

- A Prisma model delegate is now accepted as `delegate` in projects that compile with
  `strict: false`, instead of failing with TS2615 errors.

## [1.3.3] - 2026-12-28

### Fixed

- A cursor list whose `fields` leave `id` out now returns `nextCursor` and the `next`
  link. The `id` is read for the cursor and is not returned in the rows.
- `cursor=<value>` is refused with a `400` when `id` is in `security.hidden`, as
  `cursor[id]=<value>` already was.

## [1.3.2] - 2026-12-28

### Security

- `group-by` and `distinct` over a JSON column with hidden keys are now rejected with a
  `400`, because they compared the whole value.
- A `where`, `search`, `having` or `count` of the wrong type is now rejected with a
  `400` in every syntax, instead of being dropped and answering with unfiltered data.

### Changed

- `express` is now an optional peer dependency. It is loaded only by the Express
  binding, so Fastify and Hono applications do not need to install it, nor
  `@types/express` to compile.
- A JSON body now applies input it used to ignore or misread: whole-number text in
  `page`, `limit`, `skip` and `take`, sort directions in any case, Prisma's
  `{ sort, nulls }`, and every field of an `orderBy` object.
- A paged `group-by` without a sort is ordered by its `by` fields.
- Input with no clear meaning, which used to be ignored, is now rejected with a `400`:
  an unknown sort direction, a non-numeric `page` or `limit`, and an `orderBy`,
  `select`, `include`, `skip` or `take` of the wrong type.
- Reorganize the documentation in `docs/` by language (English and Spanish) and section,
  and correct statements that did not match the code: the syntax the default
  configuration reads, list and JSON path filters, the differences of Prisma 5 and 7,
  the `QUERY` method on Fastify and NestJS, and what the security options cover.

### Fixed

- Malformed input now answers `400` instead of `500`: a negative or non-integer
  `skip`, `take` or `page`, empty sort entries, an empty `select` or cursor object,
  non-text field names in `distinct`, `by` and aggregations, `group-by` without `by`,
  cursor values of the wrong type, `null` in `AND` or `OR`, and repeated or nested
  `sort` and `order` parameters in the 0.x syntax.
- A query that Prisma itself rejects answers a `400` with a generic message instead
  of a `500`.
- An empty `fields` or `$select` selects nothing in particular.
- The 0.x middlewares mounted directly apply the same checks.
- Pagination links from Fastify and Hono include the mount prefix when
  `basePathPrefix` is not set.

## [1.3.1] - 2026-12-27

### Security

- Hidden and disallowed fields are now rejected in `having`.
- `limit` and `take` always respect `maxLimit`, including on the legacy GET syntax.
- A negative `limit` is rejected with a `400`.
- The same access rules now cover cursor objects, JSON paths and composite equality
  over hidden keys, group-by rows, and legacy sorting, includes and error messages.

## [1.3.0] - 2026-12-27

### Changed

- Update `http-response-client`, which is bundled in the published code, to 3.0.2.
  The `400` errors keep their class name, status and message, with these differences:
  - `name` is `BadRequest` instead of `Error`.
  - `response`, `toObject()` and `config` no longer exist. Use `name`, `message` and `status`.
  - `JSON.stringify(error)` gives an RFC 9457 problem document (`type`, `title`,
    `status`, `detail`) instead of `{ status, config }`.
  - The errors also carry `statusCode`, `expose` and `headers`.
  - `isHttpError` and `errorHandler` of `http-response-client` 3 recognize them.

## [1.2.2] - 2026-12-27

### Changed

- Update `http-response-client`, which is bundled in the published code, to 2.0.4.
  The `400` and `404` errors keep their status, name and response.

## [1.2.1] - 2026-12-27

### Security

- Update the development dependencies with known vulnerabilities:
  `multer`, `js-yaml`, `effect`, `deepmerge-ts` and `semver`.
- No change in the published code or in its dependencies.

## [1.2.0] - 2026-09-03

Adds native NestJS integration with optional Swagger/OpenAPI metadata.

### Added

- Optional NestJS 10–12 integration at `@didactika/prisma-autoread/nest` through
  `AutoReadModule.register()`. Generated endpoints are native decorated controllers,
  so Nest's `RouterExplorer`, guards, interceptors and exception handling see them.
- Automatic optional `@nestjs/swagger` metadata for generated Nest routes, including
  tags, stable operation ids, query controls, JSON bodies, success responses and
  output content types. Nest continues to work when Swagger is not installed.

### Fixed

- Nest path normalization now runs in linear time for request-controlled paths,
  avoiding polynomial regular-expression backtracking.
- Jest can transform the ESM-only `http-response-client` v2 dependency, keeping the
  test suite compatible with the current Dependabot update.

## [1.1.2] - 2026-07-29

Makes the cursor error say what a cursor *is*. No API changes.

### Fixed

- **The cursor error blamed a field the client never named.** `?cursor=1` answered
  `Invalid value '1' for field 'id'`, which reads as a complaint about a filter
  nobody wrote and leaves the actual mistake unsaid. A cursor is a **row identifier,
  not a row number** — `cursor=1` means "start after the row whose id is 1", not
  "start at row 1" — and that is the usual misreading. The message now leads with the
  cursor, says so, and points at `page`/`limit` for positional paging:

  ```
  Invalid cursor '1': a cursor is the 'id' of the last row you saw
  (see pagination.nextCursor), not a row number, and 'id' expects a
  24-character hex ObjectId. For positional paging use page and limit instead.
  ```

  Filter errors still name the field — there the client *did* name it.

- A cursor that does not fit a numeric or date id is rejected too. Coercion is
  best-effort, so `?cursor=abc` on an `Int` id still handed the raw string to Prisma,
  which answered with a validation error of its own. Closes the half of 1.1.1's fix
  that only covered datasource-native types.
- The "no `id` field" message now suggests the object form (`cursor[uuid]=…`), which
  is how you page by any other unique column.

### Documentation

- README, `query-language.md` and `performance.md` now state up front that a cursor
  is a row identifier rather than a position, show the `?cursor[uuid]=…` form, and
  contrast both with `page`/`limit`. The parameter behaved this way all along; nothing
  said so plainly enough.

## [1.1.1] - 2026-07-29

Cursor pagination fixes. No API changes; upgrading is a drop-in.

### Fixed

- **A malformed cursor reached the driver unchecked.** The cursor was the one input
  the engine passed to Prisma without coercing or validating it. Every value is now
  checked against the id column, so `?cursor=2` returns `400` instead of a
  `PrismaClientKnownRequestError` thrown from inside `dist/index.js`. This bit hardest
  on MongoDB, where an `@db.ObjectId` id is a plain `String` in the DMMF and only the
  driver knew better (`Malformed ObjectID: … got "2", length 1`).
- **`@db.ObjectId` values are validated everywhere**, not only in the cursor:
  `?filter[id]=2`, `[in]`, `[not]` and any other whole-value operator now return
  `400 Invalid value '2' for field 'id': expected a 24-character hex ObjectId`.
  Fragment operators (`contains`, `startsWith`, `endsWith`) are exempt by design.
  `FieldMeta` carries the datasource-native type for this.
- **Exhausted cursor pages lied.** Cursor mode was inferred from `nextCursor`, which is
  absent on the last page, so the response silently fell back to offset semantics and
  reported `hasNext: true` with `first`/`last`/`next` *page* links — pointing a client
  straight back into a stream it had already finished. `OutputContext.cursorMode` now
  states the mode explicitly: the last page reports `hasNext: false` and emits no
  `next` link. A cursor pointing past the end (or at a deleted row) still returns an
  empty page rather than an error, which is Prisma's own behaviour.
- `?cursor[id]=…` (the object form) is coerced too; it used to pass the raw string
  through. Compound-unique cursors keep passing through untouched.
- Cursor pagination on a model without an `id` field now explains itself instead of
  sending `{ id: undefined }` to Prisma.

### Changed

- `OutputContext` gained the optional `cursorMode`. Custom output adapters keep
  working; they fall back to the old inference when it is absent.
- `ValueCoercer` gained `field()` / `fieldList()`, which coerce *and* check the native
  type. `scalar()` and `list()` are unchanged, so existing callers are unaffected.

## [1.1.0] - 2026-07-29

Hidden fields and MongoDB embedded documents, plus a security policy that finally
covers every dialect.

### Added

- **`security.hidden`** — fields that are never queryable **and** never returned.
  `security.fields` only limits what a client may ask for; Prisma still returns every
  column, so a field left out of the allow-list was still visible in the response.
  A hidden field is stripped from every payload after execution — no matter whether
  the row came from a plain `findMany`, a `select`, an `include`, `include=*`, an
  embedded document or the CSV output — and is rejected on the way in for filters,
  sorts, `fields`, `distinct`, `group-by` and aggregations. The rejection is worded
  exactly like an unknown field, and hidden names are removed from the
  `Available fields: …` hint, so the endpoint cannot be used to probe for sensitive
  columns. `?search=` silently drops them too.

  Paths are dotted and case-insensitive, reaching into relations and composite types:
  `hidden: ['password', 'enrolments.internalNote', 'program.subjects.uuid']`.

- **MongoDB composite types (embedded documents)** are now first-class. A `type` block
  lives in `datamodel.types`, not `datamodel.models`, so any filter that crossed into
  one failed with `Model 'Program' not found in Prisma schema`. Composite fields are
  now recognised as their own kind of field and filtered with Prisma's composite
  operators, with the right wrapper inserted automatically:

  ```
  ?filter[program][shortname]=MAT     → { program: { is: { shortname: 'MAT' } } }
  ?filter[program][subjects][type]=lab → { program: { is: { subjects: { some: { type: 'lab' } } } } }
  ```

  Nesting is unlimited, sub-fields are validated against the composite type and
  coerced to their declared type, and the explicit operators (`is`, `isNot`, `equals`,
  `isSet` for a single document; `some`, `every`, `none`, `equals`, `isEmpty`, `isSet`
  for a list) can be written by hand. `fields=program` projects the whole document.
  The legacy GET syntax (`?program[shortname]=MAT`, including `LIKE`/`STARTS_WITH`/
  `ENDS_WITH`) gets the same treatment.

- `FieldMask`, `SpecGuard` and `CompositeWhereNormalizer` are exported, along with the
  `MaskNode` and `CompositeMeta` types. `ModelMeta` gained `composite()` /
  `compositeNames()`, and `DmmfRegistry` gained `composite()` / `compositeTypeNames()`.
- Example [15-mongodb-embedded](./examples/15-mongodb-embedded).

### Fixed

- **Security policies were ignored on the legacy dialect.** `legacy: true` (the
  default) drives the frozen 0.x middleware, which never saw `security`, so
  `fields`/`relations` allow-lists applied to every protocol *except* the default one.
  The captured query plan is now validated against the same policy before execution.
- `include=*` no longer crashes on MongoDB: composite fields were emitted into Prisma's
  `include`, which rejects them. They are skipped now (embedded documents always come
  back with the row), as is an explicitly named composite.
- Values inside embedded documents are coerced on the legacy path too — a `DateTime`
  in a composite type used to reach Prisma as a raw string.
- `Model '…' not found` is now distinguished from `Composite type '…' not found`.

### Changed

- `ModelMetadata` gained `isComposite`, `composite()` and `compositeNames()`. Custom
  implementations of that interface (rare — it is normally produced by `DmmfRegistry`)
  need the three new members.

### Upgrading

Behaviour is unchanged unless you set `security` together with `legacy: true`, where
allow-lists now do what they always said they did. If a client legitimately needs a
field that is missing from `security.fields`, add it; consider moving anything you
never want returned into the new `security.hidden`.

## [1.0.0] - 2026-07-22

First stable release. A new, layered search engine sits alongside the original
middleware, which is preserved unchanged for backward compatibility.

### Added

- **`createAutoRead(options).applyTo(router)`** — declarative endpoint factory.
- **HTTP methods**: `GET` (query string), `QUERY` (JSON body, safe & idempotent),
  and `POST` (body fallback), dispatched on the same routes.
- **Input protocols**:
  - `query` — Prisma-native bracket syntax (`filter[age][gte]=30`).
  - `json` — Prisma-shaped body (`{ "where": … }`) for `QUERY`/`POST`.
  - `rsql` — RSQL/FIQL string filters (`filter=age=ge=30;name==Al*`).
  - `odata` — OData `$filter` (`$filter=age gt 30 and startswith(name,'Al')`).
  - `legacy` — the original GET syntax, reusing the frozen middleware verbatim.
- **Operators**: `eq/equals`, `ne/not`, `gt`, `gte`, `lt`, `lte`, `in`, `notIn`,
  `contains`, `startsWith`, `endsWith`, `mode`, `isNull`; logical `AND`/`OR`/`NOT`;
  relation `some`/`every`/`none`/`is`/`isNot`; JSON path filters.
- **Routes**: `list`, `count`, `aggregate` (`_sum`/`_avg`/`_min`/`_max`/`_count`) and
  `group-by`, each with a configurable path.
- **Selection & sorting**: `fields`→`select`, multi-field `sort=-a,b`, `include`,
  `distinct`.
- **Pagination**: offset (`page`/`limit`) and cursor (`cursor=`), with HAL links.
- **Output formats**: `hal` (default), `plain`, `jsonapi`, `csv`, with content
  negotiation via `?format=` or the `Accept` header.
- **Frameworks**: Express, **Fastify** and **Hono** bindings on top of a
  framework-agnostic `EndpointController`. Neither Fastify nor Hono is a dependency —
  both are typed structurally.
- **Security**: field/relation allow-lists, a `maxDepth` guard, and a **strict
  deny-by-default mode** that refuses to start without an explicit allow-list.
- **Renameable keywords**: every reserved query parameter (`filter`, `fields`, `sort`,
  `page`, `limit`, …) can be renamed globally via `Keywords.configure()` or per endpoint
  via `keywords`, so a column can share a name with a control parameter.
- **Datasource-aware JSON paths**: the provider is auto-detected from the Prisma client
  and the JSON `path` is normalised to `array` (PostgreSQL/SQLite/…) or `string`
  (MySQL/MariaDB); overridable with `provider` / `jsonPathSyntax`.
- **Performance**: cached DMMF metadata (O(1) lookups), single-pass parsing, an
  optional query-plan cache, and an `onQuery` telemetry hook.
- Full TypeScript types for the public surface.
- Documentation set under `docs/` with guides and UML diagrams (context, containers,
  domain model, use cases, classes, sequences, components, state).

### Changed

- Repository restructured into a conventional library layout (`core/`, `input/`,
  `output/`, `routes/`, `http/`, `config/`, `errors/`, `legacy/`).
- The engine is object-oriented throughout: adapters, parsers, routes, registries,
  builders and resolvers are classes with a single responsibility.
- All type declarations were moved out of implementation files into `src/types/*.d.ts`
  and are imported with `import type`.

### Deprecated

- `AutoReadMiddleware`, `FilterMiddleware`, `PaginationMiddleware` and the legacy
  parsing utilities. They remain fully supported (and are still used under the hood
  by `legacy: true`), but new code should prefer `createAutoRead`.

### Fixed

- **Express 5 compatibility**: Express 5 changed the default query parser to the flat
  one, which broke bracket notation. The engine now parses the query string itself in
  every binding, so Express 4 and 5 (and Fastify and Hono, whose parsers are flat too)
  behave identically with no configuration. The parser also guards against prototype
  pollution and caps parameter count and depth.

### Compatibility

- Verified in CI: **Node 20/22/24**, **Prisma 5/6/7**, **Express 4/5**, plus the
  Fastify and Hono bindings.
- `peerDependencies` widened to `@prisma/client >= 5.0.0`; `engines.node >= 20` added.
- The deprecated 0.x middleware, when mounted directly on Express 5, needs
  `app.set('query parser', 'extended')`. Using it through `createAutoRead({ legacy: true })`
  needs no such change.

### Notes

- JSON path filtering is only supported by PostgreSQL and MySQL (per Prisma). The
  `Json` path format is detected from the datasource provider.
