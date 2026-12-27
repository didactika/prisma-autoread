---
title: Compatibilidad
summary: Versiones admitidas, cómo se comprueba cada una y cómo pasar desde versiones anteriores.
order: 90
---

## Versiones

| | Admitidas | Cómo se comprueba |
|---|---|---|
| Node.js | 20, 22, 24 | Todas las pruebas en cada una |
| Express | 4, 5 | Todas las pruebas en ambas |
| Prisma | 5, 6, 7 | Ver abajo |
| NestJS | 10, 11, 12 | Las pruebas automáticas usan la 11 |
| Fastify | 4, 5 | Las pruebas automáticas usan un sustituto, no Fastify |
| Hono | 4 | Las pruebas automáticas usan un sustituto, no Hono |
| TypeScript | 5 | El paquete incluye declaraciones |

Las comprobaciones automáticas están en [`ci.yml`](https://github.com/didactika/prisma-autoread/blob/main/.github/workflows/ci.yml).

## Prisma

Las pruebas unitarias y de integración se ejecutan en 5, 6 y 7 con un esquema simulado; las pruebas de extremo a extremo con una base SQLite, en 5 y 6.

La librería lee el esquema del cliente generado, y cada versión pone ahí cosas distintas:

| Con | Diferencia |
|---|---|
| Prisma 7 | El cliente no dice qué relaciones son listas, así que un filtro suelto sobre una relación a muchos no se envuelve en `some`: escribe `filter[posts][some][title]=…`. Los tipos compuestos de MongoDB y las comprobaciones de `ObjectId` no están disponibles |
| Prisma 5 | El cliente no da los tipos nativos, así que la librería no rechaza un `ObjectId` incorrecto y falla en la base de datos |

El cliente debe venir del generador `prisma-client-js`. Prisma 7 exige además un adaptador de controlador (driver adapter) en tu aplicación.

## Frameworks

- Express 5 cambió su analizador de consultas por defecto. Los endpoints declarados con `createAutoRead` analizan la cadena de consulta por sí mismos y no necesitan ningún ajuste. El middleware 0.x montado directamente necesita `app.set('query parser', 'extended')`.
- Fastify 4 sirve `GET` y `POST`, no `QUERY`.
- `QUERY` en NestJS necesita una versión con `RequestMethod.QUERY`.

## Actualizar

| Desde | Qué cambia |
|---|---|
| 1.0.x | Desde la 1.1.0 las listas permitidas se aplican también a la sintaxis 0.x. Peticiones que pasaban con una lista `security.fields` y `legacy: true` pueden responder ahora `400`: amplía la lista |
| 1.2.x | Desde la 1.3.0, los errores `400` tienen `name` `BadRequest`, y ya no existen `response`, `toObject()` ni `config`: usa `name`, `message` y `status` |

## Migrar desde 0.x

El middleware 0.x sigue incluido y exportado:

```ts
import { AutoReadMiddleware, FilterMiddleware } from '@didactika/prisma-autoread';

app.set('query parser', 'extended'); // Express 5
router.use(FilterMiddleware.processQueryFilters('User'));
AutoReadMiddleware.applyToRouter(router, { modelName: 'User', findByFilter });
```

Está en desuso en favor de `createAutoRead` y se mantiene durante la serie 1.x.

**Objetivo:** pasar a `createAutoRead` sin romper a los clientes.

**Requisitos previos:** una versión 1.x instalada.

1. Sustituye el middleware por una declaración y mantén la sintaxis antigua (`legacy: true` es el valor por defecto).

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       searchable: ['firstName', 'lastName', 'email'],
   }).applyTo(router);
   ```

2. Renombra las opciones.

   | 0.x | 1.x |
   |---|---|
   | `modelName` | `model` |
   | `findByFilter` | `findByFilter` o, mejor, `delegate` |
   | `searchableFields` | `searchable` |
   | `defaultLimit`, `maxLimit` | `defaults.limit` (sintaxis moderna y cuerpos), `defaults.maxLimit` (todas las sintaxis) |
   | `basePathPrefix` | `basePathPrefix` |
   | `jsonPathSyntax` | `jsonPathSyntax` (sintaxis moderna y cuerpos) |

3. Cuando tus clientes estén listos, pon `legacy: false` y cambia sus peticiones.

   | 0.x | 1.x |
   |---|---|
   | `?firstName[LIKE]=al` | `?filter[firstName][contains]=al` |
   | `?firstName[STARTS_WITH]=Al` | `?filter[firstName][startsWith]=Al` |
   | `?campus[uuid]=A` | `?filter[campus][uuid]=A` |
   | `?or[g1][a]=1&or[g1][b]=2` | `?filter[or][0][a]=1&filter[or][1][b]=2` |
   | `?metadata[theme]=dark` | `?filter[metadata][path]=theme&filter[metadata][equals]=dark` |
   | `?sort=age&order=desc` | `?sort=-age` |
   | `?include=*` | nombra las relaciones |

**Resultado esperado:** las mismas filas para las mismas preguntas. Tras el paso 1 están disponibles `count`, los formatos de salida mediante `Accept`, la caché de planes, la telemetría y la política de seguridad, y `aggregate`, group-by y los cursores funcionan con un cuerpo JSON.

Un mismo endpoint no puede admitir las dos sintaxis de URL: usa dos durante la transición.
