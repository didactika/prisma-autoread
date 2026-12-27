---
title: Choose the output format
summary: Set the default format of a list, let clients ask for another and add your own.
order: 50
---

**Goal:** answer a list as HAL, plain JSON, JSON:API, CSV or a format of your own.

**Prerequisites:** a declared endpoint. Choosing with `?format=` needs `legacy: false`; with the 0.x syntax use the `Accept` header.

## Steps

1. Set the default.

   ```ts
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, output: 'plain' });
   ```

2. Let the client choose per request.

   ```text
   GET /users?format=csv
   GET /users            (Accept: application/vnd.api+json)
   ```

**Expected result:** the list in that format, as described in [Output formats](page:reference/output-formats).

## Add a format

1. Declare the endpoint and register an adapter on it, before or after binding it.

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

2. Ask for it with `?format=names`, or make it the default with `output: 'names'`.

**Expected result:** one name per line. With a `contentType` the body is sent as it is; without it, as JSON.

Endpoints registered with `AutoReadModule` of NestJS do not expose their configuration, so they offer the built-in formats only.
