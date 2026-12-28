---
id: DOM
status: draft
origin: code
sourceOfTruth: code
---

# Domain model

Terms are defined in the [glossary](./glossary.md).

![Domain model](./domain-model.svg)

## Business rules

| ID | Rule | Entities | Source |
| --- | --- | --- | --- |
| RN-001 | Only the declared methods and routes are served | Endpoint, Route | `src/config/options-resolver.ts:42` |
| RN-002 | The built-in input adapters check every name against the schema and the access policy | InputAdapter, AccessPolicy | `src/core/query-builder.ts:773`, `src/input/legacy.adapter.ts:49` |
| RN-003 | The built-in input adapters cap the page size at `maxLimit` | QueryPlan | `src/core/query-builder.ts:559`, `src/legacy/pagination.middleware.ts:39` |
| RN-004 | Hidden fields are removed from the rows of `list` and `group-by` | AccessPolicy, Route | `src/routes/list.route.ts:24`, `src/routes/group-by.route.ts:15` |
