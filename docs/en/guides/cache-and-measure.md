---
title: Cache query plans and measure requests
summary: Skip the parsing of repeated requests and report the time each request takes.
order: 90
---

**Goal:** less work for repeated requests, and timings in your metrics.

**Prerequisites:** a declared endpoint.

## Steps

1. Turn on the cache. `true` keeps 500 plans and drops the least recently used one.

   ```ts
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, cache: true }); // or cache: { max: 2000 }
   ```

2. Add the telemetry hook. It is called after each successful request.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       onQuery: ({ route, format, method, parseMs, execMs, cacheHit }) => {
           console.log(route, method, format, parseMs, execMs, cacheHit);
       },
   });
   ```

## Expected result

The second of two identical requests reports `cacheHit: true`.

| Field | Meaning |
|---|---|
| `route` | `list`, `count`, `aggregate` or `groupBy` |
| `format` | The output format chosen |
| `method` | HTTP method |
| `parseMs` | Time to produce the query plan |
| `execMs` | Time in the database plus rendering |
| `cacheHit` | Whether the plan came from the cache |

Only the query plan is cached, never the results: every request queries the database. The key holds the method, the route path, the query string and the body.

## Keeping queries cheap

- Index the fields you let clients filter and sort on.
- Ask for `fields` when the client needs only some columns.
- Use `count`, `aggregate` or `group-by` instead of fetching rows and reducing them in Node.js.
- Use a [cursor](page:guides/paginate-results#cursor) for deep paging.
