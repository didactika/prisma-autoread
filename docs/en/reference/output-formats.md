---
title: Output formats
summary: The formats of a list, their content types, how one is chosen and how values are converted.
order: 70
---

| Format | Content type | Shape |
|---|---|---|
| `hal` (default) | `application/json` | `data`, `pagination`, `_links` |
| `plain` | `application/json` | `data`, `meta` |
| `jsonapi` | `application/json` | `data`, `meta`, `links` |
| `csv` | `text/csv; charset=utf-8` | A header and one line per row |

Formats apply to the `list` route.

## How one is chosen

1. The `format` parameter, when it names a registered format. Unknown names are ignored. It needs `legacy: false`.
2. The `Accept` header: `application/vnd.api+json` (`jsonapi`), `text/csv` (`csv`), `application/hal+json` (`hal`).
3. The `output` of the endpoint.

## HAL

```json
{
  "data": [{ "id": 1, "firstName": "Alice" }],
  "pagination": { "page": 2, "limit": 10, "total": 25, "totalPages": 3, "hasNext": true, "hasPrev": true },
  "_links": {
    "self": { "href": "https://host/users?page=2&limit=10" },
    "first": { "href": "https://host/users?page=1&limit=10" },
    "last": { "href": "https://host/users?page=3&limit=10" },
    "prev": { "href": "https://host/users?page=1&limit=10" },
    "next": { "href": "https://host/users?page=3&limit=10" }
  }
}
```

With a cursor the links are `self` and `next`, and `pagination` adds `nextCursor`.

## plain

`{ "data": [...], "meta": { "page", "limit", "total", "totalPages", "hasNext", "hasPrev" } }`, plus `nextCursor` with a cursor.

## JSON:API

```json
{
  "data": [{ "type": "User", "id": 1, "attributes": { "firstName": "Alice" } }],
  "meta": { "page": 1, "limit": 10, "total": 25, "totalPages": 3 },
  "links": { "self": "…", "first": "…", "last": "…", "next": "…" }
}
```

`id` is taken from the `id` field of each row, so keep it in `fields`. Relations are written inside `attributes`.

## CSV

```text
id,firstName,age
1,Alice,30
2,"Doe, John",25
```

The columns are the top-level keys of the rows. Nested values and dates are written as JSON, so a date keeps its quotes. Values with a quote, a comma or a line break are quoted. An empty result is an empty body.

## Values

`BigInt` becomes a number, or text beyond the safe integer range; `Decimal` becomes a number; dates are written in ISO 8601; circular references become `null`.
