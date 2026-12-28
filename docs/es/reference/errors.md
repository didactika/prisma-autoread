---
title: Errores
summary: Los estados y mensajes de la librería y cómo los envía cada framework.
order: 80
---

Los errores de la librería tienen `status`. Cuando Prisma rechaza la propia consulta, la librería responde con su propio `400`; los demás errores de Prisma, como una conexión perdida, pasan sin estado.

| Estado | Cuándo | Mensaje |
|---|---|---|
| `400` | Campo desconocido | `Unknown field '…' on …. Available fields: …. Relations: …` |
| `400` | Campo desconocido, sintaxis 0.x con `hidden` | `Unknown field '…' on …` |
| `400` | Fuera de la lista permitida | `Cannot filter by field '…' (not allowed)` (también `sort by`, `select`, `distinct`, `group by`, `aggregate`, `paginate by`) y `Cannot traverse relation '…' (not allowed)` |
| `400` | Operadores y formas | `Unknown operator '…'`, `Invalid relation operator '…' on '…'`, `Invalid operator '…' on composite field '…'. Available: …`, `Filter must be an object`, `Relation '…' expects a nested filter object`, `Composite field '…' expects a nested filter object` |
| `400` | Paginación | `'limit' must not be negative`, `'limit' must be an integer` (también `take` y `page`), `'skip' must be a non-negative integer` |
| `400` | Orden | `'orderBy' takes objects such as { "field": "asc" }`, `Sort direction of '…' must be 'asc' or 'desc'`, `'sort' must be a single field name` (sintaxis 0.x) |
| `400` | Selección y listas de campos | `'select' must be an object naming at least one field`, `'select' takes true or false for '…'`, `'include' must be an object of relations`, `Invalid include on relation '…'`, `'…' expects field names`, `'by' must name at least one field`, `'cursor' must not be an empty object`, `'OR' expects filter objects` (también `AND`) |
| `400` | Having | `Having must be an object`, `Having on '…' expects a number`, `Invalid having value for field '…'`, `Cannot use '…' in having` |
| `400` | Contenido oculto | `Filter on '…' needs a 'path' to a readable value`, `Whole-document equality is not allowed on composite field '…'`, `Cannot use '…' in distinct`, `Cannot use '…' in group by` |
| `400` | Inclusión | `Cannot include unknown relation '…' on …` |
| `400` | Profundidad | `Filter nesting too deep`, `Include nesting too deep` |
| `400` | Valores | `Invalid value '…' for field '…': expected a 24-character hex ObjectId`, `Invalid cursor '…': …`, ``Cursor pagination needs an 'id' field on …; pass an explicit cursor object instead, e.g. cursor[uuid]=…`` |
| `400` | Texto y recuentos | `'search' must be text`, `'count' takes true, false or field names`, `'nulls' of '…' must be 'first' or 'last'`, `'or' expects nested conditions, …` (también `and`, sintaxis 0.x), `'$filter' must be a single text value` (también `$search`), `The query body must be an object` |
| `400` | Rechazada por Prisma | `Invalid query: a value or operation does not fit the data`: un valor de un tipo que no encaja en su columna, un `mode` no válido, `sum` o `avg` de un campo de texto, un group-by ordenado por un campo fuera de `by` o un cursor compuesto erróneo |
| `400` | RSQL | Mensajes que mencionan `RSQL` |
| `400` | OData | Mensajes que mencionan `$filter` |
| `400` | Sintaxis 0.x | `Invalid filter: …`, `Invalid sort field '…'. Available fields: …`, `Invalid 'or' group '…': …` |
| `400` | Modelo | `Model '…' not found in Prisma schema`, en la primera petición |
| `501` | Sin lector o formato | `Not implemented yet: input adapter for method …`, `Not implemented yet: output format '…'` |
| ninguno | Prisma, base de datos, endpoints con `findByFilter` | Su propio mensaje, como `Executor: a Prisma delegate is required for this operation` |

Un resultado vacío no es un error: `200` con `data` vacío.

## Arranque

| Mensaje |
|---|
| ``createAutoRead: `model` is required`` |
| ``createAutoRead: provide `delegate` (e.g. prisma.user) or `findByFilter` `` |
| ``createAutoRead: `security.strict` requires an explicit `security.fields` allow-list`` |
| ``createAutoRead: `security.strict` does not allow `security.relations: "*"` `` |
| ``prisma-autoread/nest: `path` is required`` |
| `prisma-autoread/nest: HTTP method '…' is not supported by this Nest version` |

## Por framework

| Framework | Qué ocurre |
|---|---|
| Express | El error va a `next`. Registra un manejador de errores después de las rutas |
| NestJS | Los errores con estado de 400 a 599 se convierten en `HttpException` |
| Fastify | El error se lanza a Fastify, que usa su `statusCode` |
| Hono | El error se lanza a Hono. Configura `app.onError` para usar `status` |
