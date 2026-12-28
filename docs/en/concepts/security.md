---
title: Security
summary: What the library checks on every request, what each security option protects and what it does not.
order: 20
---

The library builds database queries from what a client sends. It does not authenticate anyone, does not authorize per user and does not limit the request rate: put those in front of the endpoint.

## Always

- **Schema check:** field and relation names are looked up in the Prisma schema, ignoring case. An unknown name is a `400`.
- **Types:** values are converted to the type of the column. A value that cannot be converted is passed to Prisma, and its rejection is answered with a `400` that says nothing about the model.
- **Read only:** no generated route writes data.
- **Query strings:** at most 1000 parameters and 10 levels of brackets are read, and `__proto__`, `constructor` and `prototype` are dropped.

## The access policy

Without the `security` option, every field and relation of the model can be asked for, and every column is returned.

| Option | What it protects | What it does not |
|---|---|---|
| `fields` | Which fields can be filtered, sorted, selected, aggregated or grouped | What is returned: a field that is not listed still comes back in each row |
| `relations` | Which relations can be traversed or included | The columns or the number of rows of an included relation |
| `hidden` | The field is removed from the rows of `list` and `group-by` and refused in filters, `having`, sorts, cursors, `fields`, `distinct` and aggregations, as if it did not exist | It does not replace `fields` and `relations`, which say what may be asked for |
| `maxDepth` | How deep a filter, an include or a `having` can nest (12 by default) | |
| `strict` | The endpoint does not start without an explicit `fields` list, refuses `relations: '*'` and allows no relation that is not listed | |

`fields` and `relations` are lists of names that apply at every level: a filter through a relation needs the field of the related model in `fields` too. Dotted names are not supported there. `hidden` does accept dotted paths.

Hidden keys can sit inside a value. A JSON column with a hidden key, such as `metadata.secret`, is filtered only along a `path` to a readable value and cannot be used in `having`, `distinct` or `by`, which would compare the whole value. A MongoDB composite document can be compared as a whole (`equals`) only when everything inside it is readable.

When `fields`, `relations` or `hidden` restrict the endpoint, a cursor object takes only readable fields with plain values.

A request the policy refuses:

The [design of List records](page:technical/requirements/use-cases/listRecords) draws it next to the main flow.

The same policy holds for every built-in syntax, the 0.x one included. A custom input adapter has to check it itself, for example with `QueryBuilder.build` and the context it receives. Hidden fields are still removed from the rows of `list` and `group-by`. The query plan cache stores the plan an adapter returns, and its key holds the method, the route, the query string and the body.

## Limits of the checks

| What a client asks for | Limit |
|---|---|
| `limit` or `take` | At most `defaults.maxLimit` rows, in every syntax. A negative `limit` is a `400` |
| `group-by` without `limit` or `take` | Every group |
| An included to-many relation | Every related row |

## Recommendations

1. Put authentication, per-user authorization and rate limiting in front of the endpoint.
2. Use `strict: true` on anything public and list only what the client needs.
3. Put password hashes, tokens and internal flags in `hidden`, and combine it with the `fields` and `relations` allow-lists.
4. Give `group-by` requests a `limit`, with a sort on a grouped field.
5. Allow a to-many relation only when the number of its rows stays reasonable.
6. Lower `maxDepth` (4 to 6) unless you need more.
7. Expose only the routes and methods you use.
8. Answer errors without a `status` with a generic message: a Prisma error describes the query and the schema.
9. In a `findByFilter` callback, keep the restrictions of the query you receive.

[Protect an endpoint](page:guides/protect-an-endpoint) applies this step by step.
