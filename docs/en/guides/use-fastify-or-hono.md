---
title: Use Fastify or Hono
summary: Bind an endpoint to Fastify, Hono or another framework, and keep the links of the answers right.
order: 80
---

**Goal:** the same endpoint outside Express.

**Prerequisites:** a declared endpoint. `express` is not needed.

The pagination links of Fastify and Hono take the mount prefix, `/users` in these examples, from the request path. Set `basePathPrefix` to the full public path when it differs, for example behind a proxy that removes part of it.

## Fastify

1. On Fastify 5 releases that do not know `QUERY`, register it before binding. Recent releases know it already and warn if you register it again. Fastify 4 cannot serve `QUERY`: use `POST`.

   ```ts
   fastify.addHttpMethod('QUERY', { hasBody: true });
   ```

2. Bind inside a plugin with a prefix.

   ```ts
   import Fastify from 'fastify';

   const fastify = Fastify();

   fastify.register(async (scope) => {
       createAutoRead({
           model: 'User',
           delegate: prisma.user,
           legacy: false,
       }).applyToFastify(scope);
   }, { prefix: '/users' });

   await fastify.listen({ port: 3000 });
   ```

**Expected result:** `GET /users` answers the list.

## Hono

1. Bind to a sub-application and mount it.

   ```ts
   import { Hono } from 'hono';

   const users = new Hono();
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false }).applyToHono(users);

   const app = new Hono();
   app.route('/users', users);
   app.onError((err: Error & { status?: number }, c) =>
       c.json({ error: err.message }, (err.status ?? 500) as 400 | 500));

   export default app;
   ```

**Expected result:** `GET /users` answers the list. Without `onError`, Hono answers every error with `500`.

## Another framework

1. Take the controller of the endpoint and call it from your handler, once per route of `endpoint.config.routes`.

   ```ts
   const endpoint = createAutoRead({ model: 'User', delegate: prisma.user, legacy: false });
   const controller = endpoint.createController();
   const route = endpoint.config.routes[0];

   const payload = await controller.handle(route, {
       method: 'GET',
       query: { filter: { age: { gte: '30' } } },
       body: undefined,
       path: route.path,
       baseUrl: 'https://host/users',
       headers: { accept: 'application/json' },
   });
   ```

2. Send `payload.body` with `payload.status`. When `payload.contentType` is set, send the body as it is; otherwise as JSON.

**Expected result:** `payload` holds `status`, `body` and, for CSV, `contentType`. `query` must be already expanded from bracket notation into objects, and the handler has to call `controller.handles(method)` to refuse other methods.
