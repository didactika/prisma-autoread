---
title: Compatibility
summary: Supported versions, how each one is verified and how to move from earlier releases.
order: 90
---

## Versions

| | Supported | How it is verified |
|---|---|---|
| Node.js | 20, 22, 24 | Every test suite on each |
| Express | 4, 5 | Every test suite on both |
| Prisma | 5, 6, 7 | See below |
| NestJS | 10, 11, 12 | Automated tests run on 11 |
| Fastify | 4, 5 | Automated tests use a stand-in, not Fastify |
| Hono | 4 | Automated tests use a stand-in, not Hono |
| TypeScript | 5 | The package ships declarations |

The automated checks are in [`ci.yml`](https://github.com/didactika/prisma-autoread/blob/main/.github/workflows/ci.yml).

## Prisma

Unit and integration tests run on 5, 6 and 7 with a simulated schema; end-to-end tests with a SQLite database run on 5 and 6.

The library reads the schema from the generated client, and versions differ in what they put there:

| With | Difference |
|---|---|
| Prisma 7 | The client does not say which relations are lists, so a bare filter on a to-many relation is not wrapped in `some`: write `filter[posts][some][title]=…`. MongoDB composite types and `ObjectId` checks are not available |
| Prisma 5 | The client does not give native types, so a wrong `ObjectId` is not refused by the library and fails in the database |

The client must come from the `prisma-client-js` generator. Prisma 7 also requires a driver adapter in your application.

## Frameworks

- Express 5 changed its default query parser. Endpoints declared with `createAutoRead` parse the query string themselves and need no setting. The 0.x middleware mounted directly needs `app.set('query parser', 'extended')`.
- Fastify 4 serves `GET` and `POST`, not `QUERY`.
- `QUERY` on NestJS needs a version with `RequestMethod.QUERY`.

## Upgrading

| From | What changes |
|---|---|
| 1.0.x | Since 1.1.0 the allow-lists also apply to the 0.x syntax. Requests that passed with a `security.fields` list and `legacy: true` can now answer `400`: widen the list |
| 1.2.x | Since 1.3.0, `400` errors have the `name` `BadRequest`, and `response`, `toObject()` and `config` no longer exist: use `name`, `message` and `status` |

## Migrating from 0.x

The 0.x middleware still ships and is exported:

```ts
import { AutoReadMiddleware, FilterMiddleware } from '@didactika/prisma-autoread';

app.set('query parser', 'extended'); // Express 5
router.use(FilterMiddleware.processQueryFilters('User'));
AutoReadMiddleware.applyToRouter(router, { modelName: 'User', findByFilter });
```

It is deprecated in favor of `createAutoRead` and stays during 1.x.

**Goal:** move to `createAutoRead` without breaking clients.

**Prerequisites:** release 1.x installed.

1. Replace the middleware with a declaration and keep the old syntax (`legacy: true` is the default).

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       searchable: ['firstName', 'lastName', 'email'],
   }).applyTo(router);
   ```

2. Rename the options.

   | 0.x | 1.x |
   |---|---|
   | `modelName` | `model` |
   | `findByFilter` | `findByFilter`, or better `delegate` |
   | `searchableFields` | `searchable` |
   | `defaultLimit`, `maxLimit` | `defaults.limit` (modern syntax and bodies), `defaults.maxLimit` (every syntax) |
   | `basePathPrefix` | `basePathPrefix` |
   | `jsonPathSyntax` | `jsonPathSyntax` (modern syntax and bodies) |

3. When your clients are ready, set `legacy: false` and change their requests.

   | 0.x | 1.x |
   |---|---|
   | `?firstName[LIKE]=al` | `?filter[firstName][contains]=al` |
   | `?firstName[STARTS_WITH]=Al` | `?filter[firstName][startsWith]=Al` |
   | `?campus[uuid]=A` | `?filter[campus][uuid]=A` |
   | `?or[g1][a]=1&or[g1][b]=2` | `?filter[or][0][a]=1&filter[or][1][b]=2` |
   | `?metadata[theme]=dark` | `?filter[metadata][path]=theme&filter[metadata][equals]=dark` |
   | `?sort=age&order=desc` | `?sort=-age` |
   | `?include=*` | name the relations |

**Expected result:** the same rows for the same questions. After step 1, `count`, output formats through `Accept`, the plan cache, telemetry and the security policy are available, and `aggregate`, group-by and cursors work through a JSON body.

The two URL syntaxes cannot be accepted by one endpoint: run two during a transition.
