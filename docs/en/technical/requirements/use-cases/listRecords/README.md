---
id: UC-002
name: listRecords
title: List records
actor: ApiClient
package: Reading
status: draft
origin: code
sourceOfTruth: code
requirement: RF-002
layout: single
includes:
extends:
entryPoints: "GET /"
interface:
---

# UC-002 List records

Goal: Get a page of the records that match a query, in the format the client wants.

## Use case information

| Field | Value |
| --- | --- |
| Actor | API client |
| Package | Reading |

## Preconditions

- The endpoint is bound with the `list` route.

## Postconditions

- Success: A `200` with the rows, without the hidden fields, rendered in the chosen format. Nothing is written.
- Failure: The request ends in an error and no rows are returned.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Sends `GET` with a query string, or `QUERY` or `POST` with a JSON body. | The first input adapter that accepts the request builds the query plan: it checks names and policy, converts values and caps the page size. |
| 2 | Waits for the answer. | Fetches the rows and the total with the same filter, removes hidden fields and renders them with the output adapter. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | Unknown or refused name, bad operator or malformed query | `400` | Failure |
| A2 | 1 | No input adapter accepts the request, such as `QUERY` without a body on Express 5 | `501` | Failure |
| A3 | 2 | The `output` of the declaration names a format that is not registered, and the request asks for no other | `501` | Failure |
| A4 | 1 | The method is not declared | The endpoint does not answer it; on Express the request goes to the next handler | Outside the use case |
| A5 | 2 | The client asks for a format with the `format` parameter or the `Accept` header | The parameter wins over the header, and the header over the default. A name that is not registered is ignored | Success |
| A6 | 1 | The request carries a cursor | Rows start after that record; the next cursor is the `id` of the last row returned while the page is full | Success |
| A7 | 2 | Prisma rejects the arguments, such as a value that does not fit its column | `400` with a message that says nothing about the model. Any other database error is passed on | Failure |

## Specification

![Specification](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 40
skinparam ranksep 60
top to bottom direction

state "listRecords" as listRecords {
  state "Client turn" as ActorTurn
  state check <<choice>>
  state "Page returned" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : send the query
  check -down[bold]-> Result : [valid query]
  check -up[dashed]-> ActorTurn : error: [refused\nquery] A1
  check -up[dashed]-> ActorTurn : error: [no\nadapter] A2
  check -up[dashed]-> ActorTurn : error: [unknown\nformat] A3
  check -up[dashed]-> ActorTurn : error: [method\nrefused] A4
  check -down-> Result : [format asked] A5
  check -up[dashed]-> ActorTurn : error: [Prisma\nrefusal] A7
  check -down-> Result : [cursor] A6
  Result -down[bold]-> [*]
}
@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| RecordsApi | boundary | Receives the request and sends the answer | 1, 2, A4 |
| EndpointController | control | Runs the pipeline | 1, 2, A2, A5, A7 |
| QuerySpec | entity | The query plan of one request | 1, A1, A6 |
| ListRoute | control | Reads, masks and renders | 2, A3, A6 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "API client" as Client
participant EndpointController as C
participant InputAdapter as A
participant ListRoute as L
participant "Prisma\ndelegate" as P
Client -> C : GET /users
C -> A : parse(input)
A -> A : QueryBuilder.build
alt A1: unknown or refused name
  A --> Client : 400
else valid query
  A --> C : QuerySpec
  C -> L : execute(spec)
  par
    L -> P : findMany(args)
  else
    L -> P : count(where)
  end
  alt A7: rejected by Prisma
    C --> Client : 400
  else
    P --> L : rows, total
    L -> L : remove hidden fields
    L -> L : OutputAdapter.format
    L --> Client : 200
  end
end
@enduml
```

The first diagram is the main flow and a refused request, for a plan that is not in the cache. Plans can be cached: [Cache query plans](../../../../guides/cache-and-measure.md). With the 0.x syntax the input adapter drives the old middleware and checks the plan itself, without `QueryBuilder`. The query syntaxes are in [Query formats](../../../../reference/query-formats.md).

In cursor mode, when `fields` leaves `id` out, `list` reads it for the next cursor and removes it from the rows. A hidden `id` is refused as a cursor.

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `EndpointController.handle` | method | `src/http/endpoint-controller.ts:31` | 1, 2 |
| `EndpointController.plan` | method | `src/http/endpoint-controller.ts:83` | 1, A2 |
| `QueryBuilder.build` | method | `src/core/query-builder.ts:45` | 1, A1 |
| `ListRoute.execute` | method | `src/routes/list.route.ts:12` | 2, A3 |
| `ExpressBinding.apply` | method | `src/http/express.binding.ts:27` | A4 |
| `EndpointController.negotiate` | method | `src/http/endpoint-controller.ts:111` | A5 |
| `ListRoute.nextCursor` | method | `src/routes/list.route.ts:60` | A6 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `EndpointController` | `src/http/endpoint-controller.ts:20` | yes |
| `ListRoute` | `src/routes/list.route.ts:9` | yes |
| `Executor.list` | `src/core/executor.ts:13` | yes |
| `HalOutput`, `PlainOutput`, `JsonApiOutput`, `CsvOutput` | `src/config/options-resolver.ts:105` | yes |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-004 | 1, 2 | `tests/integration/http-engine.test.ts` | passed |
| TC-005 | A1, A7 | `tests/integration/input-validation.test.ts` | passed |
| TC-006 | A5 | `tests/integration/formats.test.ts` | passed |
| TC-007 | A6 | `tests/integration/advanced.test.ts` | passed |
| TC-015 | A2, A3, A4 | - | no automated test |
