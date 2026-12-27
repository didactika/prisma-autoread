---
title: prisma-autoread
summary: A library that gives a Prisma model read and search endpoints over HTTP, what it is for and which versions it supports.
order: 1
---

`@didactika/prisma-autoread` is a Node.js library for backend developers who use Prisma. You declare a model once and get HTTP endpoints that list, count, aggregate and group its records, with filtering, sorting, field selection, relation includes and pagination. The endpoints only read: no generated route writes data.

It works with Express, NestJS, Fastify and Hono. A query can arrive as a URL (bracket syntax, RSQL or a subset of OData `$filter`) or as a JSON body with the `QUERY` or `POST` method, and the answer can be HAL, plain JSON, JSON:API or CSV.

## A short example

```ts
import express, { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { createAutoRead } from '@didactika/prisma-autoread';

const prisma = new PrismaClient();
const app = express();
const users = Router();

createAutoRead({ model: 'User', delegate: prisma.user, legacy: false }).applyTo(users);
app.use('/users', users);
app.listen(3000);
```

```text
GET /users?filter[age][gte]=30&sort=-createdAt&fields=id,firstName&page=2
```

> [!IMPORTANT]
> Set `legacy: false` to use the syntax of this documentation in URLs. The default, `legacy: true`, keeps the query syntax of the 0.x releases. See [Query formats](page:reference/query-formats#the-0x-syntax).

## Supported versions

| | Versions |
|---|---|
| Node.js | 20, 22, 24 |
| Prisma | 5, 6, and 7 with [limits](page:reference/compatibility#prisma) |
| Express | 4, 5 |
| NestJS | 10, 11, 12 |
| Fastify | 4 (`GET` and `POST`), 5 |
| Hono | 4 |

[Compatibility](page:reference/compatibility) says how each one is verified.

## Where to go

- [Installation](page:getting-started/installation) and [First use](page:getting-started/first-use).
- [How it works](page:concepts/how-it-works) and [Security](page:concepts/security).
- [Query language](page:reference/query-language) and [Configuration](page:reference/configuration).
- [Troubleshooting](page:guides/troubleshooting) when a request answers with an error.
- Runnable examples are in the [`examples/`](https://github.com/didactika/prisma-autoread/tree/main/examples) folder of the repository.
