---
title: JavaScript API
summary: What the package exports, the methods of an endpoint and the Nest entry point.
order: 10
---

## `createAutoRead(options)`

Returns an `AutoReadEndpoint`. The options are in [Configuration](page:reference/configuration).

| Member | Description |
|---|---|
| `config` | The resolved options: `routes`, `keywords`, `jsonPathSyntax`, `output` and the rest |
| `applyTo(router)` | Registers the routes on an Express router and returns it |
| `applyToFastify(instance)` | Registers the routes on a Fastify instance and returns it |
| `applyToHono(app)` | Registers the routes on a Hono application and returns it |
| `createController()` | Returns an `EndpointController` for another framework |

## `EndpointController`

| Member | Description |
|---|---|
| `handles(method)` | Whether the endpoint accepts the HTTP method |
| `handle(route, request)` | Runs the pipeline and resolves to `{ status, body, contentType? }` |

`request` holds `method`, `query`, `body`, `path`, `baseUrl` and `headers`.

## `Keywords`

| Member | Description |
|---|---|
| `Keywords.DEFAULTS` | The default names |
| `Keywords.configure(overrides)` | Renames parameters for the endpoints declared afterwards |
| `Keywords.current()` | The effective global names |
| `Keywords.resolve(overrides)` | The global names with some overrides on top |
| `Keywords.reset()` | Restores the defaults |

## `OutputAdapter`

```ts
interface OutputAdapter {
    readonly name: string;
    readonly contentType?: string;
    format(result: QueryResult, ctx: OutputContext): unknown;
}
```

Register one with `endpoint.config.output.register(adapter)`.

## Errors

`NotImplementedError` (status `501`) is exported. See [Errors](page:reference/errors).

## `@didactika/prisma-autoread/nest`

| Export | Description |
|---|---|
| `AutoReadModule.register(registration)` | A dynamic module for one registration or a list. A registration is the options of `createAutoRead` plus `path` |
| `NestBinding`, `NestRequestMapper` | The parts the module is made of |

## Other exports

The package also exports the classes of the pipeline (adapters, parsers, routes, query builder, executor, bindings) and the middleware of the 0.x releases (`AutoReadMiddleware`, `FilterMiddleware`, `PaginationMiddleware` and their utilities). The public surface covered by semantic versioning is `createAutoRead`, its options, the exported types and the query syntax that clients send.
