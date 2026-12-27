---
title: API de JavaScript
summary: Qué exporta el paquete, los métodos de un endpoint y el punto de entrada de Nest.
order: 10
---

## `createAutoRead(options)`

Devuelve un `AutoReadEndpoint`. Las opciones están en [Configuración](page:reference/configuration).

| Miembro | Descripción |
|---|---|
| `config` | Las opciones resueltas: `routes`, `keywords`, `jsonPathSyntax`, `output` y el resto |
| `applyTo(router)` | Registra las rutas en un router de Express y lo devuelve |
| `applyToFastify(instance)` | Registra las rutas en una instancia de Fastify y la devuelve |
| `applyToHono(app)` | Registra las rutas en una aplicación Hono y la devuelve |
| `createController()` | Devuelve un `EndpointController` para otro framework |

## `EndpointController`

| Miembro | Descripción |
|---|---|
| `handles(method)` | Si el endpoint admite el método HTTP |
| `handle(route, request)` | Ejecuta el proceso y se resuelve en `{ status, body, contentType? }` |

`request` contiene `method`, `query`, `body`, `path`, `baseUrl` y `headers`.

## `Keywords`

| Miembro | Descripción |
|---|---|
| `Keywords.DEFAULTS` | Los nombres por defecto |
| `Keywords.configure(overrides)` | Renombra parámetros para los endpoints declarados después |
| `Keywords.current()` | Los nombres globales vigentes |
| `Keywords.resolve(overrides)` | Los nombres globales con algunos cambios encima |
| `Keywords.reset()` | Restaura los valores por defecto |

## `OutputAdapter`

```ts
interface OutputAdapter {
    readonly name: string;
    readonly contentType?: string;
    format(result: QueryResult, ctx: OutputContext): unknown;
}
```

Regístralo con `endpoint.config.output.register(adapter)`.

## Errores

Se exporta `NotImplementedError` (estado `501`). Consulta [Errores](page:reference/errors).

## `@didactika/prisma-autoread/nest`

| Exportación | Descripción |
|---|---|
| `AutoReadModule.register(registration)` | Un módulo dinámico para un registro o una lista. Un registro son las opciones de `createAutoRead` más `path` |
| `NestBinding`, `NestRequestMapper` | Las piezas de las que se compone el módulo |

## Otras exportaciones

El paquete exporta además las clases del proceso (adaptadores, analizadores, rutas, constructor de consultas, ejecutor, enlaces con frameworks) y el middleware de las versiones 0.x (`AutoReadMiddleware`, `FilterMiddleware`, `PaginationMiddleware` y sus utilidades). La superficie pública que cubre el versionado semántico es `createAutoRead`, sus opciones, los tipos exportados y la sintaxis de consulta que envían los clientes.
