---
id: RQ
status: draft
origin: code
sourceOfTruth: code
---

# Requirements catalogue

## Functional

| ID | Requirement | Priority | Origin | Confirmed by | Use cases |
| --- | --- | --- | --- | --- | --- |
| RF-001 | Declare the read routes of a model and bind them to a framework | High | code | `src/auto-read.ts:65` | `declareEndpoint()` |
| RF-002 | List the records that match a query, paged and in a chosen format | High | code | `src/routes/list.route.ts:12` | `listRecords()` |
| RF-003 | Count, aggregate and group the records | Medium | code | `src/routes/route-registry.ts:13` | `summarizeRecords()` |
| RF-004 | Add input and output adapters to an endpoint | Low | code | `src/output/output-registry.ts:7` | `extendEndpoint()` |

## Non-functional

| ID | Quality attribute | Requirement | Measure | Priority |
| --- | --- | --- | --- | --- |
| RNF-001 | Integrity | Generated routes only read | 0 write operations: only `findMany`, `count`, `aggregate`, `groupBy` or the callback are called | High |
| RNF-002 | Robustness | Query strings are bounded | 1000 parameters and 10 bracket levels | Medium |

## Business rules

The rules are in the [domain model](../domain/README.md).
