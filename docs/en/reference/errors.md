---
title: Errors
summary: The statuses and messages of the library and how each framework sends them.
order: 80
---

Errors of the library carry `status`. When Prisma rejects the query itself, the library answers with its own `400`; other errors of Prisma, such as a lost connection, pass through without a status.

| Status | When | Message |
|---|---|---|
| `400` | Unknown field | `Unknown field '…' on …. Available fields: …. Relations: …` |
| `400` | Unknown field, 0.x syntax with `hidden` | `Unknown field '…' on …` |
| `400` | Not in the allow-list | `Cannot filter by field '…' (not allowed)` (also `sort by`, `select`, `distinct`, `group by`, `aggregate`, `paginate by`) and `Cannot traverse relation '…' (not allowed)` |
| `400` | Operators and shapes | `Unknown operator '…'`, `Invalid relation operator '…' on '…'`, `Invalid operator '…' on composite field '…'. Available: …`, `Filter must be an object`, `Relation '…' expects a nested filter object`, `Composite field '…' expects a nested filter object` |
| `400` | Paging | `'limit' must not be negative`, `'limit' must be an integer` (also `take` and `page`), `'skip' must be a non-negative integer` |
| `400` | Sorting | `'orderBy' takes objects such as { "field": "asc" }`, `Sort direction of '…' must be 'asc' or 'desc'`, `'sort' must be a single field name` (0.x syntax) |
| `400` | Selection and field lists | `'select' must be an object naming at least one field`, `'select' takes true or false for '…'`, `'include' must be an object of relations`, `Invalid include on relation '…'`, `'…' expects field names`, `'by' must name at least one field`, `'cursor' must not be an empty object`, `'OR' expects filter objects` (also `AND`) |
| `400` | Having | `Having must be an object`, `Having on '…' expects a number`, `Invalid having value for field '…'`, `Cannot use '…' in having` |
| `400` | Hidden content | `Filter on '…' needs a 'path' to a readable value`, `Whole-document equality is not allowed on composite field '…'`, `Cannot use '…' in distinct`, `Cannot use '…' in group by` |
| `400` | Include | `Cannot include unknown relation '…' on …` |
| `400` | Depth | `Filter nesting too deep`, `Include nesting too deep` |
| `400` | Values | `Invalid value '…' for field '…': expected a 24-character hex ObjectId`, `Invalid cursor '…': …`, ``Cursor pagination needs an 'id' field on …; pass an explicit cursor object instead, e.g. cursor[uuid]=…`` |
| `400` | Text and counts | `'search' must be text`, `'count' takes true, false or field names`, `'nulls' of '…' must be 'first' or 'last'`, `'or' expects nested conditions, …` (also `and`, 0.x syntax), `'$filter' must be a single text value` (also `$search`), `The query body must be an object` |
| `400` | Rejected by Prisma | `Invalid query: a value or operation does not fit the data`: a value of the wrong type for its column, an invalid `mode`, `sum` or `avg` of a text field, a group-by sorted by a field outside `by`, or a wrong compound cursor |
| `400` | RSQL | Messages that mention `RSQL` |
| `400` | OData | Messages that mention `$filter` |
| `400` | 0.x syntax | `Invalid filter: …`, `Invalid sort field '…'. Available fields: …`, `Invalid 'or' group '…': …` |
| `400` | Model | `Model '…' not found in Prisma schema`, on the first request |
| `501` | No reader or format | `Not implemented yet: input adapter for method …`, `Not implemented yet: output format '…'` |
| none | Prisma, database, `findByFilter` endpoints | Their own message, such as `Executor: a Prisma delegate is required for this operation` |

An empty result is not an error: `200` with an empty `data`.

## Startup

| Message |
|---|
| ``createAutoRead: `model` is required`` |
| ``createAutoRead: provide `delegate` (e.g. prisma.user) or `findByFilter` `` |
| ``createAutoRead: `security.strict` requires an explicit `security.fields` allow-list`` |
| ``createAutoRead: `security.strict` does not allow `security.relations: "*"` `` |
| ``prisma-autoread/nest: `path` is required`` |
| `prisma-autoread/nest: HTTP method '…' is not supported by this Nest version` |

## By framework

| Framework | What happens |
|---|---|
| Express | The error goes to `next`. Register an error handler after the routes |
| NestJS | Errors with a status from 400 to 599 become an `HttpException` |
| Fastify | The error is thrown to Fastify, which uses its `statusCode` |
| Hono | The error is thrown to Hono. Set `app.onError` to use `status` |
