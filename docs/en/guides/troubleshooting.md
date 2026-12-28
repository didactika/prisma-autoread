---
title: Troubleshooting
summary: Error messages you can get from an endpoint, why they happen and what to do.
order: 100
---

Messages are quoted as they are produced. `…` stands for text that depends on your schema or request.

## A URL filter fails with `Unknown argument`

```text
Unknown argument `filter`. Available options are marked with ?.
```

The endpoint uses the 0.x syntax (`legacy: true`, the default), which reads `filter` as a field. Set `legacy: false`.

## `Invalid filter: field 'fields' not found. Available fields: …`

The same cause: `fields`, `cursor`, `format`, `avg` and the other parameters of the modern syntax do not exist in the 0.x one. Set `legacy: false`.

## A filter through a to-many relation fails with `Unknown argument`

With the 0.x syntax, filters through to-many relations are not supported. Set `legacy: false`. On Prisma 7, write `some`, `every` or `none` yourself: see [Compatibility](page:reference/compatibility#prisma).

## `Not implemented yet: input adapter for method GET`

`formats` leaves out `query`, so a request without a string `filter` or an OData parameter has no reader. Add `'query'` to `formats`.

## `Not implemented yet: input adapter for method QUERY`

The request had no JSON body. Send one, with `Content-Type: application/json`. The same message names `POST`.

## `Not implemented yet: output format '…'`

`output` names a format that is not registered. Use `hal`, `plain`, `jsonapi` or `csv`, or [register yours](page:guides/choose-an-output-format#add-a-format).

## `Unknown field '…' on …. Available fields: …`

The name is not a field of the model, or it is in `security.hidden`. With `hidden` configured, the 0.x syntax answers only `Unknown field '…' on …`.

## `Cannot filter by field '…' (not allowed)`

The field is not in `security.fields`. This includes fields of related models: add them to the list.

## `Argument `id`: Invalid value provided. Expected IntFilter or Int, provided String.`

A list was written with commas, such as `filter[id]=1,2`. Write `filter[id][in]=1,2`. The same message appears for any value that is not of the type of the column.

## `Argument `path`: Invalid value provided. Expected String, provided (String).`

A JSON column is filtered on a database that writes paths as text, such as SQLite, while the library sends a list. Set `jsonPathSyntax: 'string'`.

## `Unexpected character '-' in $filter`

OData values with a hyphen, such as dates, must be quoted: `createdAt gt '2026-01-01'`. Negative numbers cannot be written in `$filter`; use the bracket syntax or RSQL.

## `Filter on '…' needs a 'path' to a readable value`

The JSON column has keys in `security.hidden`. Filter with a `path` that leads to a value outside them.

## `Every field used for orderBy must be included in the by-arguments of the query. Missing fields: …`

A group-by has `limit` or `page` without a sort on a grouped field. Add `sort=` with one of the fields of `by`.

## `At least one selection is required for the `by` argument.`

`group-by` was called without `by`.

## `Executor: a Prisma delegate is required for this operation`

`aggregate` or `group-by` on an endpoint declared with `findByFilter`. Declare it with `delegate`.

## `Cannot include unknown relation '…' on …`

The name is not a relation. `include=*` exists only in the 0.x syntax. In a JSON body, nest relations directly, `{"posts": {"comments": true}}`, without the `include` key of Prisma.

## `Invalid cursor '…': a cursor is the '…' of the last row you saw …`

The value does not fit the column. A cursor is the identifier of a row, not its position: use `page` and `limit` for positions.

## `QUERY method is not supported.`

Fastify does not know the method. See [Use Fastify or Hono](page:guides/use-fastify-or-hono#fastify).

## `Cannot find module 'express'`

The Express binding loads `express` to read the body of `QUERY` and `POST` requests. Install it in Express applications.
