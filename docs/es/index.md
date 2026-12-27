---
title: prisma-autoread
summary: Una librería que da a un modelo de Prisma endpoints de lectura y búsqueda por HTTP, para qué sirve y qué versiones admite.
order: 1
---

`@didactika/prisma-autoread` es una librería de Node.js para quien desarrolla el backend con Prisma. Declaras un modelo una vez y obtienes endpoints HTTP que listan, cuentan, agregan y agrupan sus registros, con filtrado, ordenación, selección de campos, inclusión de relaciones y paginación. Los endpoints solo leen: ninguna ruta generada escribe datos.

Funciona con Express, NestJS, Fastify y Hono. La consulta puede llegar en la URL (sintaxis de corchetes, RSQL o una parte de `$filter` de OData) o como cuerpo JSON con el método `QUERY` o `POST`, y la respuesta puede ser HAL, JSON simple, JSON:API o CSV.

## Un ejemplo corto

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
> Pon `legacy: false` para usar en las URL la sintaxis de esta documentación. El valor por defecto, `legacy: true`, mantiene la sintaxis de consulta de las versiones 0.x. Consulta [Formatos de consulta](page:reference/query-formats#la-sintaxis-0x).

## Versiones admitidas

| | Versiones |
|---|---|
| Node.js | 20, 22, 24 |
| Prisma | 5, 6, y 7 con [límites](page:reference/compatibility#prisma) |
| Express | 4, 5 |
| NestJS | 10, 11, 12 |
| Fastify | 4 (`GET` y `POST`), 5 |
| Hono | 4 |

En [Compatibilidad](page:reference/compatibility) se explica cómo se comprueba cada una.

## Por dónde seguir

- [Instalación](page:getting-started/installation) y [Primer uso](page:getting-started/first-use).
- [Cómo funciona](page:concepts/how-it-works) y [Seguridad](page:concepts/security).
- [Lenguaje de consulta](page:reference/query-language) y [Configuración](page:reference/configuration).
- [Solución de problemas](page:guides/troubleshooting) cuando una petición responde con un error.
- Hay ejemplos ejecutables en la carpeta [`examples/`](https://github.com/didactika/prisma-autoread/tree/main/examples) del repositorio.
