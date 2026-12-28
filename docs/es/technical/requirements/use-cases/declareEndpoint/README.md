---
id: UC-001
name: declareEndpoint
title: Declarar un endpoint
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

# UC-001 Declarar un endpoint

Objetivo: Servir rutas de lectura sobre un modelo de Prisma a partir de una sola declaración.

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Declaración |

## Precondiciones

- Un cliente de Prisma generado con el modelo, y su delegado o una función `findByFilter`.

## Postcondiciones

- Éxito: Queda registrado en el framework un manejador por cada ruta declarada. El nombre del modelo se busca en el esquema en la primera petición, no ahora.
- Fallo: `createAutoRead` lanza un error y no se registra nada.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a `createAutoRead` con el modelo, el origen de datos y las opciones. | Resuelve métodos, rutas, adaptadores de entrada y de salida, política de acceso y valores por defecto, y devuelve un `AutoReadEndpoint`. |
| 2 | Lo enlaza con `applyTo`, `applyToFastify` o `applyToHono`. | Registra un manejador por ruta. |

## Flujos alternativos

| ID | Paso de inicio | Condición | Comportamiento | Fin |
| --- | --- | --- | --- | --- |
| A1 | 1 | Falta `model`, o faltan `delegate` y `findByFilter` | Lanza un error | No se declara nada |
| A2 | 1 | `security.strict` sin lista `fields`, o con `relations: '*'` | Lanza un error | No se declara nada |
| A3 | 2 | La aplicación usa NestJS | `AutoReadModule.register` declara y enlaza en una sola llamada, con un `path` | Éxito |
| A4 | 2 | Otro framework | `createController` devuelve el flujo; el desarrollador llama a `handles` y `handle` desde su manejador | Éxito |

## Especificación

![Especificación](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 80
skinparam ranksep 60
top to bottom direction

state "declareEndpoint" as declareEndpoint {
  state "Turno del desarrollador" as ActorTurn
  state check <<choice>>
  state "Rutas registradas" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : declarar y enlazar
  check -down[bold]-> Result : [opciones válidas]
  check -up[dashed]-> ActorTurn : error: [sin modelo u origen de datos] A1
  check -up[dashed]-> ActorTurn : error: [política estricta no válida] A2
  check -down-> Result : [módulo de NestJS] A3
  check -down-> Result : [manejador propio] A4
  Result -down[bold]-> [*]
}
@enduml
```

## Análisis

| Clase | Estereotipo | Responsabilidad | Flujos |
| --- | --- | --- | --- |
| DeclarationApi | boundary | Recibe las opciones y la instancia del framework | 1, 2, A3, A4 |
| OptionsResolver | control | Valida y completa las opciones | 1, A1, A2 |
| AutoReadEndpoint | entity | Guarda la configuración resuelta | 1, 2 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "Desarrollador" as Developer
participant "createAutoRead" as F
participant OptionsResolver as O
participant AutoReadEndpoint as E
participant ExpressBinding as B
Developer -> F : createAutoRead(options)
F -> E : new(options)
E -> O : resolve(options)
alt A1, A2: opciones no válidas
  O --> Developer : Error
else
  O --> E : ResolvedOptions
  Developer -> E : applyTo(router)
  E -> B : apply(router)
end
@enduml
```

Se muestra Express. Los demás enlaces reciben las mismas opciones resueltas. Las opciones están en [Configuración](../../../../reference/configuration.md).

| Elemento | Tipo | Destino en el código | Flujos |
| --- | --- | --- | --- |
| `createAutoRead` | función | `src/auto-read.ts:65` | 1 |
| `OptionsResolver.resolve` | método | `src/config/options-resolver.ts:36` | 1, A1, A2 |
| `ExpressBinding.apply` | método | `src/http/express.binding.ts:17` | 2 |
| `AutoReadModule.register` | método | `src/http/nest.binding.ts:144` | A3 |
| `createController` | método | `src/auto-read.ts:28` | A4 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `createAutoRead`, `AutoReadEndpoint` | `src/auto-read.ts:17` | sí |
| `OptionsResolver` | `src/config/options-resolver.ts:25` | sí |
| `ExpressBinding`, `FastifyBinding`, `HonoBinding` | `src/http/express.binding.ts:14` | sí |
| `NestBinding`, `AutoReadModule` | `src/http/nest.binding.ts:23` | sí |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-001 | A1, A2 | `tests/unit/config.test.ts` | superada |
| TC-002 | 1, 2 | `tests/integration/frameworks.test.ts` | superada |
| TC-003 | A3 | `tests/integration/nest.test.ts` | superada |
| TC-012 | A4 | - | sin prueba automática |
