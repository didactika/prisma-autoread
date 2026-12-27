---
title: Errors
summary: The statuses and messages of the library and how each framework sends them.
order: 80
---

Errors of the library carry `status`. Errors of Prisma do not.

| Status | When | Message |
|---|---|---|
| `400` | Unknown field | `Unknown field '…' on …. Available fields: …. Relations: …` |
| `400` | Unknown field, 0.x syntax with `hidden` | `Unknown field '…' on …` |
| `400` | Not in the allow-list | `Cannot filter by field '…' (not allowed)` (also `sort by`, `select`, `distinct`, `group by`, `aggregate`, `paginate by`) and `Cannot traverse relation '…' (not allowed)` |
| `400` | Operators and shapes | `Unknown operator '…'`, `Invalid relation operator '…' on '…'`, `Invalid operator '…' on composite field '…'. Available: …`, `Filter must be an object`, `Relation '…' expects a nested filter object`, `Composite field '…' expects a nested filter object` |
| `400` | Page size | `'limit' must not be negative` |
| `400` | Having | `Having must be an object`, `Having on '…' expects a number`, `Invalid having value for field '…'`, `Cannot use '…' in having` |
| `400` | Hidden content | `Filter on '…' needs a 'path' to a readable value`, `Whole-document equality is not allowed on composite field '…'` |
| `400` | Include | `Cannot include unknown relation '…' on …` |
| `400` | Depth | `Filter nesting too deep`, `Include nesting too deep` |
| `400` | Values | `Invalid value '…' for field '…': expected a 24-character hex ObjectId`, `Invalid cursor '…': …`, ``Cursor pagination needs an 'id' field on …; pass an explicit cursor object instead, e.g. cursor[uuid]=…`` |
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
