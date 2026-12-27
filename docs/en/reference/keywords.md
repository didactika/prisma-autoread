---
title: Keywords
summary: The reserved query parameters that can be renamed, with their default names.
order: 60
---

| Keyword | Purpose |
|---|---|
| `filter` | The filter |
| `sort` | Ordering |
| `fields` | Field selection |
| `include` | Relation includes |
| `page`, `limit` | Pagination by number |
| `cursor` | Cursor pagination |
| `search` | Search |
| `distinct` | Distinct fields |
| `format` | Output format |
| `count`, `sum`, `avg`, `min`, `max` | Aggregations |
| `by`, `having` | Group-by |

Each default name is the keyword itself. A blank new name is ignored. `$filter` and the other OData parameters, and the keys of a JSON body, cannot be renamed. To rename, see [Rename reserved parameters](page:guides/rename-reserved-parameters).
