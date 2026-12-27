---
title: Úsalo con NestJS
summary: Registra los endpoints como un módulo de Nest, con metadatos OpenAPI si Swagger está instalado.
order: 70
---

**Objetivo:** endpoints como rutas nativas de Nest.

**Requisitos previos:** una aplicación Nest 10, 11 o 12 con el cliente de Prisma generado.

## Pasos

1. Importa el módulo desde el punto de entrada de Nest. `path` es el prefijo del controlador; pasa un registro o una lista.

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

2. Arranca la aplicación.

**Resultado esperado:** Nest registra en el log una línea por ruta y método, por ejemplo `Mapped {/users, GET} route`. Los guards, los interceptores y la capa de excepciones se aplican como en cualquier controlador, y una petición rechazada responde `{ "statusCode": 400, "message": "…" }`.

## OpenAPI

Con `@nestjs/swagger` instalado en la aplicación, las rutas llevan una etiqueta con el nombre del modelo, identificadores de operación como `User_list_get`, resúmenes, los parámetros de consulta o el cuerpo, una respuesta genérica de éxito y los tipos de contenido. No hay que configurar nada: crea el documento como siempre.

```ts
const app = await NestFactory.create(AppModule);
const config = new DocumentBuilder().setTitle('API').setVersion('1.0').build();
SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
```

El paquete se busca desde el directorio de trabajo del proceso.

## El método QUERY

`methods: ['QUERY']` necesita una versión de Nest que tenga `RequestMethod.QUERY`; funciona con `@nestjs/common` 11.2.15. En una versión sin él, el módulo falla con `prisma-autoread/nest: HTTP method 'QUERY' is not supported by this Nest version`.
