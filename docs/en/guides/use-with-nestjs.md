---
title: Use with NestJS
summary: Register endpoints as a Nest module, with OpenAPI metadata when Swagger is installed.
order: 70
---

**Goal:** endpoints as native Nest routes.

**Prerequisites:** a Nest 10, 11 or 12 application with a generated Prisma Client.

## Steps

1. Import the module from the Nest entry point. `path` is the prefix of the controller; pass one registration or a list.

   ```ts
   import { Module } from '@nestjs/common';
   import { AutoReadModule } from '@didactika/prisma-autoread/nest';
   import { prisma } from './prisma';

   @Module({
       imports: [
           AutoReadModule.register([
               { path: 'users', model: 'User', delegate: prisma.user, routes: ['list', 'count'], legacy: false },
               { path: 'orders', model: 'Order', delegate: prisma.order, methods: ['GET', 'POST'], legacy: false },
           ]),
       ],
   })
   export class AppModule {}
   ```

2. Start the application.

**Expected result:** Nest logs one line per route and method, for example `Mapped {/users, GET} route`. Guards, interceptors and the exception layer apply as to any controller, and a refused request answers `{ "statusCode": 400, "message": "…" }`.

## OpenAPI

With `@nestjs/swagger` installed in the application, the routes carry a tag named after the model, operation ids such as `User_list_get`, summaries, the query parameters or the body, a generic success response and the content types. Nothing has to be configured: create the document as usual.

```ts
const app = await NestFactory.create(AppModule);
const config = new DocumentBuilder().setTitle('API').setVersion('1.0').build();
SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
```

The package is looked for from the working directory of the process.

## The QUERY method

`methods: ['QUERY']` needs a Nest version that has `RequestMethod.QUERY`; it works with `@nestjs/common` 11.2.15. On a version without it, the module fails with `prisma-autoread/nest: HTTP method 'QUERY' is not supported by this Nest version`.
