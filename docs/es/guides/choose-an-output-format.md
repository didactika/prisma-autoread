---
title: Elige el formato de salida
summary: Fija el formato por defecto de un listado, deja que los clientes pidan otro y añade el tuyo.
order: 50
---

**Objetivo:** responder un listado como HAL, JSON simple, JSON:API, CSV o un formato propio.

**Requisitos previos:** un endpoint declarado. Elegir con `?format=` necesita `legacy: false`; con la sintaxis 0.x usa la cabecera `Accept`.

## Pasos

1. Fija el formato por defecto.

   ```ts
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, output: 'plain' });
   ```

2. Deja que el cliente elija en cada petición.

   ```text
   GET /users?format=csv
   GET /users            (Accept: application/vnd.api+json)
   ```

**Resultado esperado:** el listado en ese formato, como se describe en [Formatos de salida](page:reference/output-formats).

## Añadir un formato

1. Declara el endpoint y registra en él un adaptador, antes o después de enlazarlo.

   ```ts
   import { createAutoRead, type OutputAdapter } from '@didactika/prisma-autoread';

   const names: OutputAdapter = {
       name: 'names',
       contentType: 'text/plain; charset=utf-8',
       format: (result) => result.data.map((row) => row.firstName).join('\n'),
   };

   const endpoint = createAutoRead({ model: 'User', delegate: prisma.user, legacy: false });
   endpoint.config.output.register(names);
   endpoint.applyTo(users);
   ```

2. Pídelo con `?format=names`, o ponlo por defecto con `output: 'names'`.

**Resultado esperado:** un nombre por línea. Con `contentType` el cuerpo se envía tal cual; sin él, como JSON.

Los endpoints registrados con `AutoReadModule` de NestJS no exponen su configuración, así que solo ofrecen los formatos incluidos.
