---
title: Consulta con cuerpo de petición
summary: Admite los métodos QUERY y POST para que los clientes envíen la consulta como JSON.
order: 20
---

**Objetivo:** enviar una consulta que no cabe bien en una URL.

**Requisitos previos:** un endpoint declarado.

## Pasos

1. Añade los métodos a la declaración. Deja `GET` si lo sigues queriendo.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       legacy: false,
       methods: ['GET', 'QUERY', 'POST'],
   }).applyTo(users);
   ```

2. En Fastify, consulta [Usa Fastify o Hono](page:guides/use-fastify-or-hono): algunas versiones necesitan registrar antes el método.

3. Envía la consulta con la cabecera `Content-Type: application/json`.

   ```bash
   curl -X QUERY http://localhost:3000/users \
     -H "Content-Type: application/json" \
     -d '{ "where": { "age": { "gte": 30 } }, "orderBy": [{ "createdAt": "desc" }], "page": 1, "limit": 20 }'
   ```

   `POST` admite el mismo cuerpo, para clientes y proxies que no soportan `QUERY`.

## Resultado esperado

Un `200` con la misma forma que la respuesta de `GET`. Las claves del cuerpo están en [Formatos de consulta](page:reference/query-formats#cuerpo-json).

Tres cosas cambian respecto a `GET`:

- `page`, `limit`, `skip` y `take` son números enteros; `"5"` se lee como `5`.
- Un `where`, `search`, `having` o `count` de tipo erróneo es un `400`, para que nunca se descarte un filtro sin avisar.
- Los `_links` de la respuesta no llevan el cuerpo: vuelve a enviarlo con el `page` o `cursor` del enlace.
- Sin cuerpo JSON, Express 5 y Hono responden `501`; Express 4 responde con el listado sin filtrar.

`QUERY` es un método seguro e idempotente con cuerpo, definido por el borrador del IETF [safe method with body](https://www.ietf.org/archive/id/draft-ietf-httpbis-safe-method-w-body-02.html). En Express, al activar `QUERY` o `POST` se añade al router el análisis del cuerpo JSON.

El [diseño de Listar registros](page:technical/requirements/use-cases/listRecords) dibuja la secuencia de una petición; con `QUERY` solo cambia el adaptador de entrada que lee su cuerpo.
