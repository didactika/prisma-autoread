---
title: Usa Fastify o Hono
summary: Enlaza un endpoint con Fastify, Hono u otro framework y mantén correctos los enlaces de las respuestas.
order: 80
---

**Objetivo:** el mismo endpoint fuera de Express.

**Requisitos previos:** un endpoint declarado. `express` debe seguir instalado: el paquete lo carga al importarse.

> [!IMPORTANT]
> Los enlaces de paginación de Fastify y Hono no incluyen el prefijo bajo el que montas las rutas. Pon en `basePathPrefix` la ruta completa de montaje, `/users` en estos ejemplos.

## Fastify

1. En las versiones de Fastify 5 que no conocen `QUERY`, regístralo antes de enlazar. Las recientes ya lo conocen y avisan si lo registras de nuevo. Fastify 4 no puede servir `QUERY`: usa `POST`.

   ```ts
   fastify.addHttpMethod('QUERY', { hasBody: true });
   ```

2. Enlaza dentro de un plugin con prefijo.

   ```ts
   import Fastify from 'fastify';

   const fastify = Fastify();

   fastify.register(async (scope) => {
       createAutoRead({
           model: 'User',
           delegate: prisma.user,
           legacy: false,
           basePathPrefix: '/users',
       }).applyToFastify(scope);
   }, { prefix: '/users' });

   await fastify.listen({ port: 3000 });
   ```

**Resultado esperado:** `GET /users` responde con el listado.

## Hono

1. Enlaza con una subaplicación y móntala.

   ```ts
   import { Hono } from 'hono';

   const users = new Hono();
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, basePathPrefix: '/users' }).applyToHono(users);

   const app = new Hono();
   app.route('/users', users);
   app.onError((err: Error & { status?: number }, c) =>
       c.json({ error: err.message }, (err.status ?? 500) as 400 | 500));

   export default app;
   ```

**Resultado esperado:** `GET /users` responde con el listado. Sin `onError`, Hono responde `500` a cualquier error.

## Otro framework

1. Toma el controlador del endpoint y llámalo desde tu manejador, una vez por cada ruta de `endpoint.config.routes`.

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

2. Envía `payload.body` con `payload.status`. Si hay `payload.contentType`, envía el cuerpo tal cual; si no, como JSON.

**Resultado esperado:** `payload` contiene `status`, `body` y, para CSV, `contentType`. `query` debe llegar ya expandida de la notación de corchetes a objetos, y el manejador tiene que llamar a `controller.handles(method)` para rechazar los demás métodos.
