---
title: How it works
summary: The steps a request goes through, from the framework to the database and back, and the parts that take part.
order: 10
---

A declaration with `createAutoRead` builds an endpoint: the model, the data source, the routes, the accepted methods and the access policy. Binding it to a framework registers one handler per route. The handlers only translate requests and responses; one pipeline does the rest, so every framework behaves the same way.

![Containers: bindings, controller, input adapters, query builder, routes, executor and output adapters, with Prisma and the database](asset:diagrams/containers.svg)

## The path of a request

1. The **binding** (Express, NestJS, Fastify or Hono) turns the request into a neutral form: method, parsed query string, body, path, base address and headers.
2. The **controller** looks up the query plan in the cache, when the cache is on.
3. Otherwise the first **input adapter** that accepts the request parses it: the URL syntaxes for `GET`, the JSON body for `QUERY` and `POST`.
4. The **query builder** checks every field and relation against the Prisma schema and the access policy, maps the operators to Prisma ones and converts the values to the type of their column. The result is a neutral, Prisma-shaped plan.
5. The **route** (`list`, `count`, `aggregate` or `group-by`) runs the plan with the Prisma delegate. `list` fetches the rows and the total in parallel with the same filter.
6. For `list`, hidden fields are removed from the rows and the **output adapter** renders them.

The transport (HTTP method) and the syntax of the query are independent: every syntax produces the same plan, and every output format reads the same result.

![Sequence of a list request that is not in the cache](asset:diagrams/sequence-list.svg)

With `legacy: true`, step 3 runs the middleware of the 0.x releases, captures the Prisma arguments it builds and checks them against the access policy.

## How a request can end

![States of a request inside the pipeline, including every way it can be rejected](asset:diagrams/state.svg)

A request is answered with `200`, passed on by Express when the endpoint does not accept its method, or ends in an error: see [Errors](page:reference/errors). In the modern syntaxes nothing reaches the database before the checks of step 4.

## Terms

| Term | Meaning |
|---|---|
| Route | One operation on a model: list, count, aggregate or group-by |
| Input adapter | Reads one syntax and produces a query plan |
| Query plan | The Prisma-shaped arguments of one request |
| Output adapter | Renders a result in one format |
| Binding | The glue between a framework and the pipeline |
| Access policy | What may be asked, what may be reached and how deep: the `security` option |
