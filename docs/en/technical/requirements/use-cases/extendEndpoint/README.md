---
id: UC-004
name: extendEndpoint
title: Extend an endpoint
actor: Developer
package: Declaration
status: draft
origin: code
sourceOfTruth: code
requirement: RF-004
layout: single
includes:
extends:
entryPoints:
interface:
---

# UC-004 Extend an endpoint

Goal: Make an endpoint answer in another format, or read another kind of request.

## Use case information

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Declaration |

## Preconditions

- An endpoint returned by `createAutoRead`.

## Postconditions

- Success: The adapter is part of that endpoint only, before or after binding it.
- Failure: The endpoint keeps its adapters.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Implements `OutputAdapter` and calls `endpoint.config.output.register`. | Stores it under its `name`. |
| 2 | Names it in `output`, or lets clients send it in the `format` parameter. | Renders `list` answers with it, with its `contentType` when it has one. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | The new adapter reads requests (`InputAdapter`, `endpoint.config.input.register`) | It is asked after the adapters already registered, so it only gets what none of them accepts. It has to apply the access policy itself, for example with `QueryBuilder.build` and the context it receives | Success |
| A2 | 1 | The endpoint was registered with `AutoReadModule` | Its configuration is not exposed: only the built-in adapters are available | Failure |
| A3 | 1 | The `name` is already registered for output | The new adapter replaces the previous one | Success |

## Specification

![Specification](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 80
skinparam ranksep 60
top to bottom direction

state "extendEndpoint" as extendEndpoint {
  state "Developer turn" as ActorTurn
  state check <<choice>>
  state "Adapter registered" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : register an adapter
  check -down[bold]-> Result : [configuration exposed]
  check -up[dashed]-> ActorTurn : error: [Nest module] A2
  check -down-> Result : [input adapter] A1
  check -down-> Result : [same name] A3
  Result -down[bold]-> [*]
}
@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| ExtensionApi | boundary | Takes the adapter | 1, 2, A2 |
| OutputRegistry | entity | Output adapters by name | 1, 2, A3 |
| InputRegistry | entity | Input adapters in order | A1 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "Developer" as Developer
participant AutoReadEndpoint as E
participant OutputRegistry as R
participant ListRoute as L
participant OutputAdapter as A
Developer -> E : config.output
Developer -> R : register(adapter)
== A later list request ==
L -> R : get(format)
R --> L : adapter
L -> A : format(result, context)
A --> L : body
@enduml
```

A complete example is in [Choose the output format](../../../../guides/choose-an-output-format.md). A2 has no step here: the module builds its bindings without returning their options.

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `OutputRegistry.register` | method | `src/output/output-registry.ts:7` | 1, A3 |
| `InputRegistry.resolve` | method | `src/input/input-registry.ts:14` | A1 |
| `ListRoute.execute` | method | `src/routes/list.route.ts:16` | 2 |
| `NestBinding` | class | `src/http/nest.binding.ts:32` | A2 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `OutputRegistry` | `src/output/output-registry.ts:4` | yes |
| `InputRegistry` | `src/input/input-registry.ts:6` | yes |
| `OutputAdapter`, `InputAdapter` | `src/types/adapters.d.ts:23` | yes |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-010 | 1, 2, A1, A2, A3 | - | no automated test |
