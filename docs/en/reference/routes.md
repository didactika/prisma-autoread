---
title: Routes
summary: The four routes, their paths, the Prisma call each one makes and the shape of its answer.
order: 30
---

| Route | Prisma call | Default path | Answer |
|---|---|---|---|
| `list` | `findMany` and `count` | `/` | The [output format](page:reference/output-formats) |
| `count` | `count` | `/count` | `{ "count": 12 }` |
| `aggregate` | `aggregate` | `/aggregate` | `{ "_count": 4, "_avg": { "age": 30.75 } }` |
| `groupBy` | `groupBy` | `/group-by` | `{ "data": [ { "_count": 1, "role": "admin" } ] }` |

Paths are relative to where you mount the endpoint. All routes read the same filter.

## Declaring them

```ts
routes: ['list', 'count', 'aggregate', 'groupBy']   // default paths
routes: { list: true, count: { path: '/total' } }   // custom paths; false or absent disables
```

Every route answers to every method in `methods`. On Express, a request with another method is passed to the next handler.

## Aggregation parameters

| Parameter | Value | Routes |
|---|---|---|
| `sum`, `avg`, `min`, `max` | Comma-separated fields | `aggregate`, `groupBy` |
| `count` | `true` or comma-separated fields | `aggregate`, `groupBy` |
| `by` | Comma-separated fields, required: without it the answer is a `400` | `groupBy` |
| `having` | Prisma `having` object, checked against the access policy | `groupBy` |

A JSON body takes the same names, and also the Prisma spellings `_sum`, `_avg`, `_min`, `_max` (as objects) and `_count`. `BigInt` results are numbers, or text beyond the safe integer range, and `Decimal` results are numbers. Hidden fields are removed from the rows of `group-by`.
