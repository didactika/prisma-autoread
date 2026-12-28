---
id: UC-004
name: extendEndpoint
title: Ampliar un endpoint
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

# UC-004 Ampliar un endpoint

Objetivo: Hacer que un endpoint responda en otro formato, o que lea otro tipo de petición.

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Desarrollador |
| Paquete | Declaración |

## Precondiciones

- Un endpoint devuelto por `createAutoRead`.

## Postcondiciones

- Éxito: El adaptador forma parte solo de ese endpoint, antes o después de enlazarlo.
- Fallo: El endpoint conserva sus adaptadores.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Implementa `OutputAdapter` y llama a `endpoint.config.output.register`. | Lo guarda con su `name`. |
| 2 | Lo nombra en `output`, o deja que los clientes lo envíen en el parámetro `format`. | Representa con él las respuestas de `list`, con su `contentType` si lo tiene. |

## Flujos alternativos

| ID | Paso de inicio | Condición | Comportamiento | Fin |
| --- | --- | --- | --- | --- |
| A1 | 1 | El adaptador nuevo lee peticiones (`InputAdapter`, `endpoint.config.input.register`) | Se le consulta después de los ya registrados, así que solo recibe lo que ninguno acepta. Tiene que aplicar él la política de acceso, por ejemplo con `QueryBuilder.build` y el contexto que recibe | Éxito |
| A2 | 1 | El endpoint se registró con `AutoReadModule` | Su configuración no queda expuesta: solo hay los adaptadores incluidos | Fallo |
| A3 | 1 | El `name` ya está registrado como salida | El adaptador nuevo sustituye al anterior | Éxito |

## Especificación

![Especificación](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 80
skinparam ranksep 60
top to bottom direction

state "extendEndpoint" as extendEndpoint {
  state "Turno del desarrollador" as ActorTurn
  state check <<choice>>
  state "Adaptador registrado" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : registrar un adaptador
  check -down[bold]-> Result : [configuración expuesta]
  check -up[dashed]-> ActorTurn : error: [módulo de Nest] A2
  check -down-> Result : [adaptador de entrada] A1
  check -down-> Result : [mismo nombre] A3
  Result -down[bold]-> [*]
}
@enduml
```

## Análisis

| Clase | Estereotipo | Responsabilidad | Flujos |
| --- | --- | --- | --- |
| ExtensionApi | boundary | Recibe el adaptador | 1, 2, A2 |
| OutputRegistry | entity | Adaptadores de salida por nombre | 1, 2, A3 |
| InputRegistry | entity | Adaptadores de entrada en orden | A1 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "Desarrollador" as Developer
participant AutoReadEndpoint as E
participant OutputRegistry as R
participant ListRoute as L
participant OutputAdapter as A
Developer -> E : config.output
Developer -> R : register(adapter)
== Una petición de listado posterior ==
L -> R : get(format)
R --> L : adapter
L -> A : format(result, context)
A --> L : body
@enduml
```

Hay un ejemplo completo en [Elegir el formato de salida](../../../../guides/choose-an-output-format.md). A2 no tiene paso aquí: el módulo crea sus enlaces sin devolver sus opciones.

| Elemento | Tipo | Destino en el código | Flujos |
| --- | --- | --- | --- |
| `OutputRegistry.register` | método | `src/output/output-registry.ts:7` | 1, A3 |
| `InputRegistry.resolve` | método | `src/input/input-registry.ts:14` | A1 |
| `ListRoute.execute` | método | `src/routes/list.route.ts:16` | 2 |
| `NestBinding` | clase | `src/http/nest.binding.ts:32` | A2 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `OutputRegistry` | `src/output/output-registry.ts:4` | sí |
| `InputRegistry` | `src/input/input-registry.ts:6` | sí |
| `OutputAdapter`, `InputAdapter` | `src/types/adapters.d.ts:23` | sí |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-010 | 1, 2, A1, A2, A3 | - | sin prueba automática |
