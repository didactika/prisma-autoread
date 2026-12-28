---
id: UC-002
name: listRecords
title: Listar registros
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

# UC-002 Listar registros

Objetivo: Obtener una página de los registros que cumplen una consulta, en el formato que quiere el cliente.

## Información del caso de uso

| Campo | Valor |
| --- | --- |
| Actor | Cliente de la API |
| Paquete | Lectura |

## Precondiciones

- El endpoint está enlazado con la ruta `list`.

## Postcondiciones

- Éxito: Un `200` con las filas, sin los campos ocultos, en el formato elegido. No se escribe nada.
- Fallo: La petición termina en un error y no se devuelven filas.

## Flujo principal

| Paso | Actor | Sistema |
| --- | --- | --- |
| 1 | Envía `GET` con una cadena de consulta, o `QUERY` o `POST` con un cuerpo JSON. | El primer adaptador de entrada que acepta la petición construye el plan de consulta: comprueba nombres y política, convierte valores y limita el tamaño de página. |
| 2 | Espera la respuesta. | Obtiene las filas y el total con el mismo filtro, quita los campos ocultos y las representa con el adaptador de salida. |

## Flujos alternativos

| ID | Paso de inicio | Condición | Comportamiento | Fin |
| --- | --- | --- | --- | --- |
| A1 | 1 | Nombre desconocido o rechazado, operador erróneo o consulta mal formada | `400` | Fallo |
| A2 | 1 | Ningún adaptador de entrada acepta la petición, como `QUERY` sin cuerpo en Express 5 | `501` | Fallo |
| A3 | 2 | El `output` de la declaración nombra un formato sin registrar y la petición no pide otro | `501` | Fallo |
| A4 | 1 | El método no está declarado | El endpoint no la responde; en Express la petición pasa al siguiente manejador | Fuera del caso de uso |
| A5 | 2 | El cliente pide un formato con el parámetro `format` o la cabecera `Accept` | El parámetro gana a la cabecera, y la cabecera al valor por defecto. Un nombre sin registrar se ignora | Éxito |
| A6 | 1 | La petición lleva un cursor | Las filas empiezan después de ese registro; el siguiente cursor es el `id` de la última fila devuelta mientras la página esté completa | Éxito |
| A7 | 2 | Prisma rechaza los argumentos, como un valor que no cabe en su columna | `400` con un mensaje que no dice nada del modelo. Cualquier otro error de la base de datos se propaga | Fallo |

## Especificación

![Especificación](./specification.svg)

```plantuml specification
@startuml
!theme plain
hide empty description
skinparam nodesep 40
skinparam ranksep 60
top to bottom direction

state "listRecords" as listRecords {
  state "Turno del cliente" as ActorTurn
  state check <<choice>>
  state "Página devuelta" as Result

  [*] -down[bold]-> ActorTurn
  ActorTurn -down[bold]-> check : enviar la consulta
  check -down[bold]-> Result : [consulta válida]
  check -up[dashed]-> ActorTurn : error: [rechazada] A1
  check -up[dashed]-> ActorTurn : error: [sin\nadaptador] A2
  check -up[dashed]-> ActorTurn : error: [formato\nerróneo] A3
  check -up[dashed]-> ActorTurn : error: [sin\nmétodo] A4
  check -down-> Result : [formato pedido] A5
  check -up[dashed]-> ActorTurn : error: [Prisma] A7
  check -down-> Result : [cursor] A6
  Result -down[bold]-> [*]
}
@enduml
```

## Análisis

| Clase | Estereotipo | Responsabilidad | Flujos |
| --- | --- | --- | --- |
| RecordsApi | boundary | Recibe la petición y envía la respuesta | 1, 2, A4 |
| EndpointController | control | Ejecuta el flujo | 1, 2, A2, A5, A7 |
| QuerySpec | entity | El plan de consulta de una petición | 1, A1, A6 |
| ListRoute | control | Lee, filtra lo oculto y representa | 2, A3, A6 |

## Diseño

![Secuencia](./sequence.svg)

```plantuml sequence
@startuml
!theme plain
actor "Cliente" as Client
participant EndpointController as C
participant InputAdapter as A
participant ListRoute as L
participant "Prisma\ndelegate" as P
Client -> C : GET /users
C -> A : parse(input)
A -> A : QueryBuilder.build
alt A1: nombre desconocido o rechazado
  A --> Client : 400
else consulta válida
  A --> C : QuerySpec
  C -> L : execute(spec)
  par
    L -> P : findMany(args)
  else
    L -> P : count(where)
  end
  alt A7: rechazada por Prisma
    C --> Client : 400
  else
    P --> L : rows, total
    L -> L : quita los campos ocultos
    L -> L : OutputAdapter.format
    L --> Client : 200
  end
end
@enduml
```

El primer diagrama es el flujo principal y una petición rechazada, con un plan que no está en la caché. Los planes se pueden guardar en caché: [Cachear planes](../../../../guides/cache-and-measure.md). Con la sintaxis 0.x el adaptador de entrada usa el middleware antiguo y comprueba él el plan, sin `QueryBuilder`. Las sintaxis de consulta están en [Formatos de consulta](../../../../reference/query-formats.md).

Con cursor, cuando `fields` deja fuera `id`, `list` lo lee para el siguiente cursor y lo quita de las filas. Un `id` oculto se rechaza como cursor.

| Elemento | Tipo | Destino en el código | Flujos |
| --- | --- | --- | --- |
| `EndpointController.handle` | método | `src/http/endpoint-controller.ts:31` | 1, 2 |
| `EndpointController.plan` | método | `src/http/endpoint-controller.ts:83` | 1, A2 |
| `QueryBuilder.build` | método | `src/core/query-builder.ts:45` | 1, A1 |
| `ListRoute.execute` | método | `src/routes/list.route.ts:12` | 2, A3 |
| `ExpressBinding.apply` | método | `src/http/express.binding.ts:27` | A4 |
| `EndpointController.negotiate` | método | `src/http/endpoint-controller.ts:111` | A5 |
| `ListRoute.nextCursor` | método | `src/routes/list.route.ts:60` | A6 |

## Implementación

| Elemento | Ubicación | Verificado |
| --- | --- | --- |
| `EndpointController` | `src/http/endpoint-controller.ts:20` | sí |
| `ListRoute` | `src/routes/list.route.ts:9` | sí |
| `Executor.list` | `src/core/executor.ts:13` | sí |
| `HalOutput`, `PlainOutput`, `JsonApiOutput`, `CsvOutput` | `src/config/options-resolver.ts:105` | sí |

## Pruebas

| Prueba | Cubre | Ubicación | Resultado |
| --- | --- | --- | --- |
| TC-004 | 1, 2 | `tests/integration/http-engine.test.ts` | superada |
| TC-005 | A1, A7 | `tests/integration/input-validation.test.ts` | superada |
| TC-006 | A5 | `tests/integration/formats.test.ts` | superada |
| TC-007 | A6 | `tests/integration/advanced.test.ts` | superada |
| TC-015 | A2, A3, A4 | - | sin prueba automática |
