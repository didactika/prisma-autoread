---
id: UC-003
name: summarizeRecords
title: Resumir registros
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

# UC-003 Resumir registros

Objetivo: Obtener recuentos, agregaciones o grupos de los registros que cumplen la consulta sin traerlos.

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Cliente de la API |
| Paquete | Lectura |

## Precondiciones

- El endpoint está enlazado con `count`, `aggregate` o `groupBy`.

## Postcondiciones

- Éxito: Un `200` con JSON: el recuento, las agregaciones o los grupos. El formato de salida no se aplica.
- Fallo: La petición termina en un error.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Llama a la ruta `count`, `aggregate` o `group-by` con un filtro y, en las dos últimas, los campos. | Construye el plan de consulta con las mismas comprobaciones que un listado. |
| 2 | Espera la respuesta. | Ejecuta `count`, `aggregate` o `groupBy` en el delegado y responde. Los campos ocultos se quitan de los grupos. |

## Flujos alternativos

| ID | Paso de inicio | Condición | Comportamiento | Fin |
| --- | --- | --- | --- | --- |
| A1 | 1 | Nombre desconocido o rechazado, operador erróneo o consulta mal formada | `400` | Fallo |
| A2 | 2 | `group-by` sin `by` | `400` | Fallo |
| A3 | 2 | `aggregate` o `group-by` en un endpoint declarado con `findByFilter` | Un error sin estado; `count` sí funciona | Fallo |

## Especificación

![Especificación](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 110
skinparam ranksep 60
top to bottom direction

state "summarizeRecords" as summarizeRecords {
  state "Turno del cliente" as ActorTurn
  state check <<choice>>
  state "Totales devueltos" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : pedir totales
  check -down[bold]-> Result : [petición válida]
  check -up[dashed]-> ActorTurn : error: [consulta rechazada] A1
  check -up[dashed]-> ActorTurn : error: [sin grupo] A2
  check -up[dashed]-> ActorTurn : error: [sin delegado] A3
  Result -down[bold]-> [*]
}
@enduml
```

## Análisis

| Clase | Estereotipo | Responsabilidad | Flujos |
| --- | --- | --- | --- |
| RecordsApi | boundary | Recibe la petición y envía la respuesta | 1, 2 |
| EndpointController | control | Ejecuta el flujo | 1, 2, A1 |
| QuerySpec | entity | El plan de consulta de una petición | 1, A1 |
| GroupByRoute | control | Exige los campos de grupo | A2 |
| Executor | control | Llama al delegado | 2, A3 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "Cliente de la API" as Client
participant EndpointController as C
participant InputAdapter as A
participant Route as R
participant "Prisma\ndelegate" as P
Client -> C : GET /users/group-by
C -> A : parse(input)
A -> A : QueryBuilder.build
alt A1: nombre desconocido o rechazado
  A --> Client : 400
else petición válida
  A --> C : QuerySpec
  C -> R : execute(spec)
  alt A2: group-by sin by
    R --> Client : 400
  else
    R -> P : count | aggregate | groupBy
    P --> R : result
    R -> R : quita los ocultos
    R --> Client : 200
  end
end
@enduml
```

El diagrama es el flujo principal y las peticiones rechazadas, con un plan que no está en la caché. Route representa a `CountRoute`, `AggregateRoute` o `GroupByRoute`, y cada una llama a su método del delegado. Los parámetros están en [Contar, agregar y agrupar](../../../../guides/aggregate-and-group.md).

| Elemento | Tipo | Destino en el código | Flujos |
| --- | --- | --- | --- |
| `QueryBuilder.build` | método | `src/core/query-builder.ts:45` | 1, A1 |
| `CountRoute, AggregateRoute, GroupByRoute` | clases | `src/routes/group-by.route.ts:9` | 2, A2 |
| `Executor.count` | método | `src/core/executor.ts:29` | 2 |
| `Executor.aggregate` | método | `src/core/executor.ts:38` | 2, A3 |
| `Executor.groupBy` | método | `src/core/executor.ts:53` | 2, A3 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `CountRoute` | `src/routes/count.route.ts:6` | sí |
| `AggregateRoute` | `src/routes/aggregate.route.ts:7` | sí |
| `GroupByRoute` | `src/routes/group-by.route.ts:9` | sí |
| `Executor` | `src/core/executor.ts:9` | sí |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-008 | 1, 2 | `tests/integration/aggregations.test.ts` | superada |
| TC-009 | A1, A2 | `tests/integration/input-validation.test.ts` | superada |
| TC-013 | A3 | - | sin prueba automática |
