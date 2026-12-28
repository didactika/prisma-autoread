---
title: Query with a request body
summary: Accept the QUERY and POST methods so clients can send a query as JSON.
order: 20
---

**Goal:** send a query that does not fit comfortably in a URL.

**Prerequisites:** a declared endpoint.

## Steps

1. Add the methods to the declaration. Keep `GET` if you still want it.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       legacy: false,
       methods: ['GET', 'QUERY', 'POST'],
   }).applyTo(users);
   ```

2. On Fastify, see [Use Fastify or Hono](page:guides/use-fastify-or-hono): some versions need the method registered first.

3. Send the query with the header `Content-Type: application/json`.

   ```bash
   curl -X QUERY http://localhost:3000/users \
     -H "Content-Type: application/json" \
     -d '{ "where": { "age": { "gte": 30 } }, "orderBy": [{ "createdAt": "desc" }], "page": 1, "limit": 20 }'
   ```

   `POST` takes the same body, for clients and proxies that do not support `QUERY`.

## Expected result

A `200` with the same shape as the `GET` answer. The keys of the body are listed in [Query formats](page:reference/query-formats#json-body).

Three things differ from `GET`:

- `page`, `limit`, `skip` and `take` are whole numbers; `"5"` is read as `5`.
- A `where`, `search`, `having` or `count` of the wrong type is a `400`, so that a filter is never silently dropped.
- The `_links` of the answer do not carry the body: send it again with the `page` or `cursor` of the link.
- Without a JSON body, Express 5 and Hono answer `501`; Express 4 answers with the unfiltered list.

`QUERY` is a safe and idempotent method with a body, defined by the IETF draft [safe method with body](https://www.ietf.org/archive/id/draft-ietf-httpbis-safe-method-w-body-02.html). On Express, JSON body parsing is added to the router when `QUERY` or `POST` is enabled.

The [design of List records](page:technical/requirements/use-cases/listRecords) draws the sequence of a request; a `QUERY` differs only in the input adapter that reads its body.
