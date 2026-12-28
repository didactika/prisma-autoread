---
id: UC-003
name: summarizeRecords
title: Summarize records
actor: ApiClient
package: Reading
status: draft
origin: code
sourceOfTruth: code
requirement: RF-003
layout: single
includes:
extends:
entryPoints:
interface:
---

# UC-003 Summarize records

Goal: Get counts, aggregations or groups of the matching records without fetching them.

## Use case information

| Field | Value |
| --- | --- |
| Actor | API client |
| Package | Reading |

## Preconditions

- The endpoint is bound with `count`, `aggregate` or `groupBy`.

## Postconditions

- Success: A `200` with JSON: the count, the aggregations or the groups. The output format does not apply.
- Failure: The request ends in an error.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls the `count`, `aggregate` or `group-by` path with a filter and, for the last two, the fields. | Builds the query plan with the same checks as a list. |
| 2 | Waits for the answer. | Runs `count`, `aggregate` or `groupBy` on the delegate and answers. Hidden fields are removed from the groups. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | Unknown or refused name, bad operator or malformed query | `400` | Failure |
| A2 | 2 | `group-by` without `by` | `400` | Failure |
| A3 | 2 | `aggregate` or `group-by` on an endpoint declared with `findByFilter` | An error without a status; `count` works | Failure |

## Specification

![Specification](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 80
skinparam ranksep 60
top to bottom direction

state "summarizeRecords" as summarizeRecords {
  state "Client turn" as ActorTurn
  state check <<choice>>
  state "Totals returned" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : ask for totals
  check -down[bold]-> Result : [valid request]
  check -up[dashed]-> ActorTurn : error: [refused] A1
  check -up[dashed]-> ActorTurn : error: [no group field] A2
  check -up[dashed]-> ActorTurn : error: [no delegate] A3
  Result -down[bold]-> [*]
}
@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| RecordsApi | boundary | Receives the request and sends the answer | 1, 2 |
| EndpointController | control | Runs the pipeline | 1, 2, A1 |
| QuerySpec | entity | The query plan of one request | 1, A1 |
| GroupByRoute | control | Requires the group fields | A2 |
| Executor | control | Calls the delegate | 2, A3 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "API client" as Client
participant EndpointController as C
participant InputAdapter as A
participant Route as R
participant "Prisma\ndelegate" as P
Client -> C : GET /users/group-by
C -> A : parse(input)
A -> A : QueryBuilder.build
alt A1: unknown or refused name
  A --> Client : 400
else valid request
  A --> C : QuerySpec
  C -> R : execute(spec)
  alt A2: group-by without by
    R --> Client : 400
  else
    R -> P : count | aggregate | groupBy
    P --> R : result
    R -> R : remove hidden fields from groups
    R --> Client : 200
  end
end
@enduml
```

The diagram is the main flow and the refused requests, for a plan that is not in the cache. Route stands for `CountRoute`, `AggregateRoute` or `GroupByRoute`, and each calls its own delegate method. The parameters are in [Count, aggregate and group](../../../../guides/aggregate-and-group.md).

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `QueryBuilder.build` | method | `src/core/query-builder.ts:45` | 1, A1 |
| `CountRoute, AggregateRoute, GroupByRoute` | classes | `src/routes/group-by.route.ts:9` | 2, A2 |
| `Executor.count` | method | `src/core/executor.ts:29` | 2 |
| `Executor.aggregate` | method | `src/core/executor.ts:38` | 2, A3 |
| `Executor.groupBy` | method | `src/core/executor.ts:53` | 2, A3 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `CountRoute` | `src/routes/count.route.ts:6` | yes |
| `AggregateRoute` | `src/routes/aggregate.route.ts:7` | yes |
| `GroupByRoute` | `src/routes/group-by.route.ts:9` | yes |
| `Executor` | `src/core/executor.ts:9` | yes |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-008 | 1, 2 | `tests/integration/aggregations.test.ts` | passed |
| TC-009 | A1, A2 | `tests/integration/input-validation.test.ts` | passed |
| TC-013 | A3 | - | no automated test |
