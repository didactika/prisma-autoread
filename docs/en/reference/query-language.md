---
title: Query language
summary: Filtering, relations, JSON columns, sorting, selection, includes, search and pagination in the bracket syntax.
order: 40
---

This page uses the bracket syntax of `GET` (`legacy: false`). A JSON body uses the same names and operators; see [Query formats](page:reference/query-formats) for it and for RSQL and OData.

## Filtering

```text
GET /users?filter[age][gte]=30
GET /users?filter[firstName]=Alice
GET /users?filter[id][in]=1,2,3
```

Values are converted to the type of the column: `Int`, `BigInt`, `Float`, `Decimal`, `Boolean` (`true`, `false`) and `DateTime` (any date JavaScript can read). The text `null` becomes `null`.

| Operator | Prisma |
|---|---|
| `eq`, `equals` | `equals` |
| `ne`, `not` | `not` |
| `gt`, `gte`, `lt`, `lte` | the same |
| `in` | `in` |
| `nin`, `notIn` | `notIn` |
| `contains`, `like` | `contains` |
| `startsWith`, `sw` | `startsWith` |
| `endsWith`, `ew` | `endsWith` |
| `mode` | `mode`, where your database supports it |
| `search` | `search`, where your Prisma setup supports full-text search |
| `isNull` | `equals: null` when `true`, `not: null` otherwise. Only for nullable columns |

Operator names are not case-sensitive. A bare value is equality.

### Lists

`in` and `notIn` accept commas. Without an operator, repeat the parameter:

```text
filter[id][in]=1,2
filter[id]=1&filter[id]=2
filter[id][]=1&filter[id][]=2
```

`filter[id]=1,2` is not a list, and neither is the indexed form `filter[id][in][0]=1`.

## Logical groups

```text
GET /users?filter[or][0][active]=true&filter[or][1][age][lt]=18
→ { OR: [ { active: true }, { age: { lt: 18 } } ] }

GET /users?filter[not][active]=true
→ { NOT: { active: true } }
```

`and`, `or`, `not` and their uppercase forms can be nested.

## Relations

```text
filter[posts][title][startsWith]=Hello
→ { posts: { some: { title: { startsWith: 'Hello' } } } }

filter[posts][none][published]=false
filter[customer][email][contains]=@corp
filter[customer][is][email][contains]=@corp
```

A bare filter on a to-many relation is wrapped in `some`; a to-one relation is nested as it is. The operators are `some`, `every`, `none`, `is` and `isNot`, and each takes a filter object. On Prisma 7 the automatic `some` does not happen: see [Compatibility](page:reference/compatibility#prisma).

## Embedded documents (MongoDB)

A `type` block of a MongoDB schema is filtered like a relation, and the wrapper is added for you:

```prisma
type Program {
  shortname String
  subjects  Subject[]
}

type Subject {
  type String
}
```

```text
filter[program][shortname]=MAT
→ { program: { is: { shortname: 'MAT' } } }

filter[program][subjects][type]=lab
→ { program: { is: { subjects: { some: { type: 'lab' } } } } }
```

| Shape | Operators |
|---|---|
| One document | `is`, `isNot`, `equals`, `isSet` |
| List of documents | `some`, `every`, `none`, `equals`, `isEmpty`, `isSet` |

Write the operator when you need another one, such as `filter[program][isNot][shortname]=MAT`. `fields=program` selects the whole document, and `include=program` does nothing because documents always come with the row. This applies to Prisma 5 and 6. `equals` compares the whole document, and is refused when part of it is [not readable](page:concepts/security#the-access-policy).

An `@db.ObjectId` value that is not 24 hexadecimal characters is a `400` on Prisma 6.

## JSON columns

```text
filter[metadata][path]=theme&filter[metadata][equals]=dark
filter[metadata][path]=address.city&filter[metadata][string_contains]=Vig
```

The path is a dot-separated text, or a repeated `filter[metadata][path][]=address`. Do not use indexes (`path[0]`). The library writes it in the [syntax of your database](page:reference/configuration#json-path-syntax). Text that looks like a number or a boolean is converted.

When a key of the column is in `security.hidden`, the filter needs a `path` that leads to a readable value.

## Sorting

```text
sort=-createdAt,lastName   → orderBy: [{ createdAt: 'desc' }, { lastName: 'asc' }]
```

Only fields of the model. Without `sort`, the [default](page:reference/configuration#defaults) applies.

## Selection, includes and distinct

```text
fields=id,firstName,email    → select
include=posts[comments]      → include, nested
distinct=email               → distinct
```

An empty `fields` selects nothing in particular, as if absent. `fields` takes no relations. Prisma does not allow `select` with `include`, so when both are given `fields` wins. `include=*` is not supported. An included to-many relation brings all its rows. `total` counts the rows that match the filter, without `distinct`.

## Search

```text
search=alice
```

An `OR` of `contains` over the `searchable` fields, combined with the filter by `AND`.

## Pagination

| Parameter | Meaning |
|---|---|
| `page` | Page number, from 1 |
| `limit` | Page size. Defaults to 10 and is capped at `maxLimit` (100 by default). A negative value is a `400` |
| `cursor` | Identifier of the row to start after. `cursor[uuid]=…` uses another unique column |

A value that is not a whole number is a `400`, and an empty one is ignored. See [Paginate results](page:guides/paginate-results).

## Limits

At most 1000 parameters are read, and a parameter with more than 10 bracket levels is ignored without an error.
