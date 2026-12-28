---
title: Solución de problemas
summary: Mensajes de error que puede dar un endpoint, por qué ocurren y qué hacer.
order: 100
---

Los mensajes se citan tal como se producen. `…` es el texto que depende de tu esquema o de la petición.

## Un filtro en la URL falla con `Unknown argument`

```text
Unknown argument `filter`. Available options are marked with ?.
```

El endpoint usa la sintaxis 0.x (`legacy: true`, el valor por defecto), que lee `filter` como un campo. Pon `legacy: false`.

## `Invalid filter: field 'fields' not found. Available fields: …`

La misma causa: `fields`, `cursor`, `format`, `avg` y los demás parámetros de la sintaxis moderna no existen en la de 0.x. Pon `legacy: false`.

## Un filtro a través de una relación a muchos falla con `Unknown argument`

La sintaxis 0.x no admite filtros a través de relaciones a muchos. Pon `legacy: false`. Con Prisma 7, escribe tú `some`, `every` o `none`: consulta [Compatibilidad](page:reference/compatibility#prisma).

## `Not implemented yet: input adapter for method GET`

`formats` no incluye `query`, así que una petición sin un `filter` de texto ni un parámetro de OData no tiene quien la lea. Añade `'query'` a `formats`.

## `Not implemented yet: input adapter for method QUERY`

La petición no traía cuerpo JSON. Envíalo, con `Content-Type: application/json`. El mismo mensaje nombra `POST`.

## `Not implemented yet: output format '…'`

`output` nombra un formato que no está registrado. Usa `hal`, `plain`, `jsonapi` o `csv`, o [registra el tuyo](page:guides/choose-an-output-format#añadir-un-formato).

## `Unknown field '…' on …. Available fields: …`

El nombre no es un campo del modelo, o está en `security.hidden`. Con `hidden` configurado, la sintaxis 0.x responde solo `Unknown field '…' on …`.

## `Cannot filter by field '…' (not allowed)`

El campo no está en `security.fields`. Incluye los campos de los modelos relacionados: añádelos a la lista.

## `Argument `id`: Invalid value provided. Expected IntFilter or Int, provided String.`

Se ha escrito una lista con comas, como `filter[id]=1,2`. Escribe `filter[id][in]=1,2`. El mismo mensaje aparece con cualquier valor que no sea del tipo de la columna.

## `Argument `path`: Invalid value provided. Expected String, provided (String).`

Se filtra una columna JSON en una base de datos que escribe las rutas como texto, como SQLite, mientras la librería envía una lista. Pon `jsonPathSyntax: 'string'`.

## `Unexpected character '-' in $filter`

Los valores de OData con guion, como las fechas, van entre comillas: `createdAt gt '2026-01-01'`. En `$filter` no se pueden escribir números negativos; usa la sintaxis de corchetes o RSQL.

## `Filter on '…' needs a 'path' to a readable value`

La columna JSON tiene claves en `security.hidden`. Filtra con un `path` que lleve a un valor que no esté entre ellas.

## `Every field used for orderBy must be included in the by-arguments of the query. Missing fields: …`

Un group-by lleva `limit` o `page` sin orden sobre un campo agrupado. Añade `sort=` con uno de los campos de `by`.

## `At least one selection is required for the `by` argument.`

Se ha llamado a `group-by` sin `by`.

## `Executor: a Prisma delegate is required for this operation`

`aggregate` o `group-by` en un endpoint declarado con `findByFilter`. Decláralo con `delegate`.

## `Cannot include unknown relation '…' on …`

El nombre no es una relación. `include=*` solo existe en la sintaxis 0.x. En un cuerpo JSON, anida las relaciones directamente, `{"posts": {"comments": true}}`, sin la clave `include` de Prisma.

## `Invalid cursor '…': a cursor is the '…' of the last row you saw …`

El valor no encaja con la columna. Un cursor es el identificador de una fila, no su posición: para posiciones usa `page` y `limit`.

## `QUERY method is not supported.`

Fastify no conoce el método. Consulta [Usa Fastify o Hono](page:guides/use-fastify-or-hono#fastify).

## `Cannot find module 'express'`

El enlace con Express carga `express` para leer el cuerpo de las peticiones `QUERY` y `POST`. Instálalo en las aplicaciones Express.
