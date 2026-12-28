---
title: Query formats
summary: The RSQL, OData, JSON body and 0.x syntaxes, and how one is chosen for a request.
order: 50
---

## Which syntax reads a request

| Request | Syntax |
|---|---|
| `QUERY` or `POST` with a JSON body | JSON body |
| `GET` with `legacy: true` | 0.x |
| `GET` where `filter` is a text | RSQL |
| `GET` with `$filter`, `$orderby` or `$select` | OData |
| Any other `GET` | [Bracket syntax](page:reference/query-language) |

`formats: ['query', 'rsql']` restricts the URL syntaxes. Keep `query`: without it, a request with no filter has no reader and answers `501`.

## RSQL

```text
filter=age=ge=30;name==Al*          age >= 30 AND name starts with 'Al'
filter=active==true,age=lt=18       active OR age < 18
filter=(a==1,b==2);c==3             (a OR b) AND c
filter=role=in=(admin,editor)       role in the list
filter=posts.title==Hello*          through a relation
```

| Token | Meaning |
|---|---|
| `;` | AND, binds tighter than OR |
| `,` | OR |
| `==`, `!=` | equals, not |
| `=gt=`, `=ge=`, `=lt=`, `=le=` | comparisons |
| `=in=(…)`, `=out=(…)` | in, notIn |
| `=like=` | contains |
| `*` in `==` | `Al*` starts with, `*ce` ends with, `*x*` contains |

Values can be quoted with `"` or `'`. The other parameters (`sort`, `fields`, `page` and so on) work as in the bracket syntax.

## OData

```text
$filter=age gt 30 and startswith(name,'Al')
$filter=not (age lt 18) or campus/uuid eq 'A'
$orderby=age desc,name&$select=id,name&$top=20&$skip=40
```

A subset of OData v4: `eq ne gt ge lt le`, `and or not`, parentheses and `contains`, `startswith`, `endswith` with a field and a value. Quote text and dates; negative numbers are not supported.

A request is read as OData only if it has `$filter`, `$orderby` or `$select`. `$top`, `$skip` and `$search` work together with one of them. In an OData request, `limit`, `page`, `sort`, `include` and the other parameters are ignored, except `format`.

## JSON body

```json
{
  "where": { "age": { "gte": 30 }, "OR": [{ "active": true }, { "age": { "lt": 18 } }] },
  "orderBy": [{ "createdAt": "desc" }],
  "select": { "id": true, "firstName": true },
  "distinct": ["email"],
  "cursor": 42,
  "page": 1,
  "limit": 20,
  "search": "alice"
}
```

| Key | Notes |
|---|---|
| `where` | Operators as in the [query language](page:reference/query-language). `AND` and `OR` are lists, `NOT` is one object. `{ "is": null }` on a relation is not supported |
| `orderBy` | A list of objects, or one object; several fields in one object apply in order. A field takes `asc` or `desc`, in any case, or `{ "sort": "asc", "nulls": "last" }` (`first` or `last`, for nullable columns) |
| `select` | Scalar fields set to `true` |
| `include` | `{ "posts": { "comments": true } }`, without a nested `include` key |
| `page`, `limit`, `skip`, `take` | Whole numbers, or text holding one. `limit` and `take` are capped at `maxLimit`; a negative `take` pages backwards, a negative `limit` is a `400` |
| `search`, `distinct`, `cursor` | As in the URL |
| `by`, `having` | [Group-by](page:guides/aggregate-and-group) |
| `sum`, `avg`, `min`, `max`, `count` | Also `_sum`, `_avg`, `_min`, `_max`, `_count` |

The body is not Prisma's `findMany` arguments: other keys are ignored.

## The 0.x syntax

With `legacy: true`, the default, URLs keep the syntax of the 0.x releases:

| Request | Meaning |
|---|---|
| `?age=30` | equality |
| `?firstName[LIKE]=al` | contains (also `EXACT`, `STARTS_WITH`, `ENDS_WITH`) |
| `?campus[uuid]=A` | field of a to-one relation |
| `?or[g1][firstName]=Alice&or[g1][lastName]=Jones` | OR group; `and[…]` likewise |
| `?metadata[theme]=dark` | value inside a JSON column |
| `?search=`, `?include=` (also `*`), `?page=`, `?limit=`, `?sort=`, `?order=` | controls; `limit` is capped at `maxLimit` and cannot be negative |

What it does not have: filters through to-many relations, `fields`, `distinct`, `cursor`, `format`, the aggregation parameters, renamed keywords and the `limit`, `sort` and `order` of `defaults`. Its JSON filters always send a list path, so they fail on MySQL and SQLite. Do not repeat a field inside a group. The security policy applies to it too.

A `QUERY` or `POST` body is read the same way with `legacy: true` or `false`.
