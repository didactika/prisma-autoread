---
title: Configuration
summary: Every option of createAutoRead with its default, the defaults and security objects and the data source.
order: 20
---

## Options

| Option | Default | Description |
|---|---|---|
| `model` | required | Prisma model name, such as `'User'` |
| `delegate` | | Prisma model delegate, such as `prisma.user`. Needed for `aggregate` and `group-by` |
| `findByFilter` | | Callback used instead of `delegate`. One of the two is required |
| `methods` | `['GET']` | `GET`, `QUERY`, `POST` |
| `routes` | `['list']` | See [Routes](page:reference/routes) |
| `output` | `'hal'` | Default [output format](page:reference/output-formats) |
| `legacy` | `true` | `true` reads the 0.x URL syntax, `false` the modern ones |
| `formats` | `['query', 'rsql', 'odata']` | URL syntaxes accepted when `legacy` is `false` |
| `searchable` | `[]` | Fields the search parameter looks in. Without any, `search` is ignored by the modern syntaxes. Hidden fields are removed |
| `defaults` | see below | Page size and sort |
| `security` | everything allowed | See below |
| `keywords` | global names | See [Keywords](page:reference/keywords) |
| `provider` | detected | Database provider, used for the JSON path syntax |
| `jsonPathSyntax` | from the provider | `'array'` or `'string'` |
| `cache` | off | `true` (500 plans) or `{ max }` |
| `onQuery` | | Telemetry callback |
| `basePathPrefix` | none | Prefix of the generated links. Express inserts it before the mount path. NestJS adds it unless the mount path already starts with it. Fastify and Hono use it as the whole mount path, which they otherwise take from the request path |

Without `model`, or without both `delegate` and `findByFilter`, `createAutoRead` throws.

## `defaults`

```ts
defaults: { limit: 10, maxLimit: 100, sort: 'id', order: 'asc' }
```

`limit` is the page size when the client sends none. `maxLimit` caps the `limit` and `take` of a client in every syntax, the 0.x one included; a negative `limit` is a `400`. `sort` and `order` apply when no sort is asked for, and are skipped if the model has no such field. With `legacy: true`, URL requests ignore `limit`, `sort` and `order` of `defaults` and use `10`, `id` and `asc`; `maxLimit` applies to them too.

## `security`

| Key | Default | Description |
|---|---|---|
| `fields` | `'*'` | Names that can be filtered, sorted, selected, aggregated or grouped |
| `relations` | `'*'` (`[]` with `strict`) | Names that can be traversed or included |
| `hidden` | none | Fields removed from the rows of `list` and `group-by` and refused in requests. Dotted paths reach relations, composite types and JSON keys |
| `maxDepth` | `12` | Nesting limit of filters, includes and `having` |
| `strict` | `false` | Requires `fields` and refuses `relations: '*'` |

Names are compared ignoring case. See [Security](page:concepts/security).

## Data source

With `delegate`, every route is available. With `findByFilter`, only `list` and `count` work, and the callback does the query:

```ts
createAutoRead({
    model: 'User',
    findByFilter: async ({ where, include, orderBy, take, skip }) => {
        const [data, total] = await Promise.all([
            prisma.user.findMany({ where, include, orderBy, take, skip }),
            prisma.user.count({ where }),
        ]);
        return { data, total };
    },
});
```

The callback can return `{ data, total }` or an array. Return `total`: the `count` route takes it from there. In the modern syntaxes the argument can also carry `select`, `distinct` and `cursor`.

## JSON path syntax

| Syntax | Path sent to Prisma | Chosen for |
|---|---|---|
| `array` | `['a', 'b']` | Every provider except the ones below, and when none is detected |
| `string` | `'$.a.b'` | `mysql`, `mariadb` |

The provider is read from the Prisma Client of the delegate. SQLite takes paths as text but is not in the list: set `jsonPathSyntax: 'string'` for it. The 0.x URL syntax always uses `array`. Which databases can filter JSON at all depends on Prisma.
