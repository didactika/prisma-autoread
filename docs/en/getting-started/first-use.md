---
title: First use
summary: Build a small API over a SQLite database and send it a filtered, sorted and counted request.
order: 20
---

**Goal:** a running API with a `/users` endpoint that answers filtered requests.

**Prerequisites:** Node.js 20 or later, and an empty folder. The steps use SQLite, so no database server is needed.

## Steps

1. Create the project and install the packages.

   ```bash
   npm init -y
   npm install @didactika/prisma-autoread @prisma/client@6 express
   npm install --save-dev prisma@6 tsx typescript @types/express @types/node
   ```

2. Write `prisma/schema.prisma`.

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

3. Create the database and generate the client.

   ```bash
   npx prisma db push
   ```

4. Write `server.ts`.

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

5. Start the server.

   ```bash
   npx tsx server.ts
   ```

6. In another terminal, ask for the users older than 26. The `-g` option stops curl from reading the brackets.

   ```bash
   curl -g "http://localhost:3000/users?filter[age][gt]=26&fields=id,firstName"
   ```

7. Count them.

   ```bash
   curl -g "http://localhost:3000/users/count?filter[age][gt]=26"
   ```

## Expected result

The list answers with `200`, the matching rows, the pagination and the links:

```json
{
  "data": [{ "id": 1, "firstName": "Alice" }],
  "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1, "hasNext": false, "hasPrev": false },
  "_links": { "self": { "href": "http://localhost:3000/users/?filter%5Bage%5D%5Bgt%5D=26&fields=id%2CfirstName&page=1&limit=10" } }
}
```

`_links` also holds `first` and `last`. The count answers:

```json
{ "count": 1 }
```

## What you get when you set nothing

| Setting | Default |
|---|---|
| Routes | `list` only |
| Methods | `GET` |
| URL syntax | The 0.x one (`legacy: true`) |
| Output | HAL |
| Page size | 10, at most 100 |
| Sort | `id` ascending, when the model has an `id` field |
| Access | Every field and relation. See [Protect an endpoint](page:guides/protect-an-endpoint) |

Next: [Query language](page:reference/query-language).
