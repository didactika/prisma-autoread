---
id: UC-001
name: declareEndpoint
title: Declare an endpoint
actor: Developer
package: Declaration
status: draft
origin: code
sourceOfTruth: code
requirement: RF-001
layout: single
includes:
extends:
entryPoints:
interface:
---

# UC-001 Declare an endpoint

Goal: Serve read routes over a Prisma model from one declaration.

## Use case information

| Field | Value |
| --- | --- |
| Actor | Developer |
| Package | Declaration |

## Preconditions

- A generated Prisma client with the model, and its delegate or a `findByFilter` callback.

## Postconditions

- Success: One handler per declared route is registered on the framework. The model name is looked up in the schema on the first request, not now.
- Failure: `createAutoRead` throws and nothing is registered.

## Main flow

| Step | Actor | System |
| --- | --- | --- |
| 1 | Calls `createAutoRead` with the model, the data source and the options. | Resolves methods, routes, input and output adapters, access policy and defaults, and returns an `AutoReadEndpoint`. |
| 2 | Binds it with `applyTo`, `applyToFastify` or `applyToHono`. | Registers one handler per route. |

## Alternative flows

| ID | Starts at step | Condition | Behaviour | Ends |
| --- | --- | --- | --- | --- |
| A1 | 1 | `model` is missing, or both `delegate` and `findByFilter` | Throws an error | Nothing is declared |
| A2 | 1 | `security.strict` without a `fields` list, or with `relations: '*'` | Throws an error | Nothing is declared |
| A3 | 2 | The application uses NestJS | `AutoReadModule.register` declares and binds in one call, with a `path` | Success |
| A4 | 2 | Another framework | `createController` returns the pipeline; the developer calls `handles` and `handle` from their own handler | Success |

## Specification

![Specification](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 80
skinparam ranksep 60
top to bottom direction

state "declareEndpoint" as declareEndpoint {
  state "Developer turn" as ActorTurn
  state check <<choice>>
  state "Routes registered" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : declare and bind
  check -down[bold]-> Result : [valid options]
  check -up[dashed]-> ActorTurn : error: [no model or data source] A1
  check -up[dashed]-> ActorTurn : error: [invalid strict policy] A2
  check -down-> Result : [NestJS module] A3
  check -down-> Result : [own handler] A4
  Result -down[bold]-> [*]
}
@enduml
```

## Analysis

| Class | Stereotype | Handles | Flows |
| --- | --- | --- | --- |
| DeclarationApi | boundary | Takes the options and the framework instance | 1, 2, A3, A4 |
| OptionsResolver | control | Validates and completes the options | 1, A1, A2 |
| AutoReadEndpoint | entity | Holds the resolved configuration | 1, 2 |

## Design

![Sequence](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "Developer" as Developer
participant "createAutoRead" as F
participant OptionsResolver as O
participant AutoReadEndpoint as E
participant ExpressBinding as B
Developer -> F : createAutoRead(options)
F -> E : new(options)
E -> O : resolve(options)
alt A1, A2: invalid options
  O --> Developer : Error
else
  O --> E : ResolvedOptions
  Developer -> E : applyTo(router)
  E -> B : apply(router)
end
@enduml
```

Express is shown. The other bindings take the same resolved options. The options are listed in [Configuration](../../../../reference/configuration.md).

| Element | Kind | Code target | Flows |
| --- | --- | --- | --- |
| `createAutoRead` | function | `src/auto-read.ts:65` | 1 |
| `OptionsResolver.resolve` | method | `src/config/options-resolver.ts:36` | 1, A1, A2 |
| `ExpressBinding.apply` | method | `src/http/express.binding.ts:17` | 2 |
| `AutoReadModule.register` | method | `src/http/nest.binding.ts:144` | A3 |
| `createController` | method | `src/auto-read.ts:28` | A4 |

## Implementation

| Element | Location | Verified |
| --- | --- | --- |
| `createAutoRead`, `AutoReadEndpoint` | `src/auto-read.ts:17` | yes |
| `OptionsResolver` | `src/config/options-resolver.ts:25` | yes |
| `ExpressBinding`, `FastifyBinding`, `HonoBinding` | `src/http/express.binding.ts:14` | yes |
| `NestBinding`, `AutoReadModule` | `src/http/nest.binding.ts:23` | yes |

## Tests

| Test | Covers | Location | Result |
| --- | --- | --- | --- |
| TC-001 | A1, A2 | `tests/unit/config.test.ts` | passed |
| TC-002 | 1, 2 | `tests/integration/frameworks.test.ts` | passed |
| TC-003 | A3 | `tests/integration/nest.test.ts` | passed |
| TC-012 | A4 | - | no automated test |
