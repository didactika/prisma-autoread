---
title: Primer uso
summary: Crea una API pequeña sobre una base de datos SQLite y envíale una petición filtrada, ordenada y contada.
order: 20
---

**Objetivo:** una API en marcha con un endpoint `/users` que responde a peticiones filtradas.

**Requisitos previos:** Node.js 20 o posterior y una carpeta vacía. Los pasos usan SQLite, así que no hace falta un servidor de base de datos.

## Pasos

1. Crea el proyecto e instala los paquetes.

   ```bash
   npm init -y
   npm install @didactika/prisma-autoread @prisma/client@6 express
   npm install --save-dev prisma@6 tsx typescript @types/express @types/node
   ```

2. Escribe `prisma/schema.prisma`.

   ```prisma
   generator client {
     provider = "prisma-client-js"
   }

   datasource db {
     provider = "sqlite"
     url      = "file:./dev.db"
   }

   model User {
     id        Int    @id @default(autoincrement())
     firstName String
     email     String @unique
     age       Int
   }
   ```

3. Crea la base de datos y genera el cliente.

   ```bash
   npx prisma db push
   ```

4. Escribe `server.ts`.

   ```ts
   import express, { Router, type NextFunction, type Request, type Response } from 'express';
   import { PrismaClient } from '@prisma/client';
   import { createAutoRead } from '@didactika/prisma-autoread';

   const prisma = new PrismaClient();
   const app = express();
   const users = Router();

   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       legacy: false,
       routes: ['list', 'count'],
       searchable: ['firstName', 'email'],
   }).applyTo(users);

   app.use('/users', users);

   app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
       res.status(err.status ?? 500).json({ error: err.message });
   });

   async function start(): Promise<void> {
       if ((await prisma.user.count()) === 0) {
           await prisma.user.create({ data: { firstName: 'Alice', email: 'alice@example.com', age: 30 } });
           await prisma.user.create({ data: { firstName: 'Bob', email: 'bob@example.com', age: 25 } });
       }
       app.listen(3000);
   }

   void start();
   ```

5. Arranca el servidor.

   ```bash
   npx tsx server.ts
   ```

6. En otra terminal, pide los usuarios mayores de 26. La opción `-g` evita que curl interprete los corchetes.

   ```bash
   curl -g "http://localhost:3000/users?filter[age][gt]=26&fields=id,firstName"
   ```

7. Cuéntalos.

   ```bash
   curl -g "http://localhost:3000/users/count?filter[age][gt]=26"
   ```

## Resultado esperado

El listado responde `200` con las filas que coinciden, la paginación y los enlaces:

```json
{
  "data": [{ "id": 1, "firstName": "Alice" }],
  "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false },
  "_links": { "self": { "href": "http://localhost:3000/users/?filter%5Bage%5D%5Bgt%5D=26&fields=id%2CfirstName&page=1&limit=10" } }
}
```

`_links` incluye además `first` y `last`. El recuento responde:

```json
{ "count": 1 }
```

## Lo que obtienes si no configuras nada

| Ajuste | Valor por defecto |
|---|---|
| Rutas | Solo `list` |
| Métodos | `GET` |
| Sintaxis de la URL | La de 0.x (`legacy: true`) |
| Salida | HAL |
| Tamaño de página | 10, como máximo 100 |
| Orden | `id` ascendente, si el modelo tiene un campo `id` |
| Acceso | Todos los campos y relaciones. Consulta [Protege un endpoint](page:guides/protect-an-endpoint) |

Siguiente: [Lenguaje de consulta](page:reference/query-language).
