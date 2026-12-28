---
title: Count, aggregate and group
summary: Add the count, aggregate and group-by routes and ask for totals, averages and groups.
order: 40
---

**Goal:** totals and groups without fetching the rows.

**Prerequisites:** a declaration with a `delegate` (not `findByFilter`). Parameters such as `avg` or `by` in a URL need `legacy: false`; with a body they work in both.

## Steps

1. Enable the routes.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       legacy: false,
       routes: ['list', 'count', 'aggregate', 'groupBy'],
   }).applyTo(users);
   ```

2. Count with the same filter as the list.

   ```text
   GET /users/count?filter[active]=true      → { "count": 12 }
   ```

3. Aggregate. `sum`, `avg`, `min` and `max` take a list of fields; `count` takes `true` or a list of fields.

   ```text
   GET /users/aggregate?avg=age&count=true&filter[active]=true
   → { "_count": 4, "_avg": { "age": 30.75 } }
   ```

4. Group. `by` is required.

   ```text
   GET /users/group-by?by=role
   → { "data": [ { "_count": 1, "role": "admin" }, { "_count": 4, "role": "user" } ] }
   ```

5. Page a group-by with `limit`. Without a sort, the groups are ordered by the `by` fields; a sort must use those fields. `limit` and `take` are capped at `defaults.maxLimit`.

   ```text
   GET /users/group-by?by=role&sort=role&limit=10
   ```

## Expected result

- `aggregate` without any aggregation answers `{ "_count": n }`.
- `group-by` always includes `_count`, and applies no default page size. It sorts by the `by` fields only when paged without a sort.
- These routes ignore the output format.

`having` uses the shape of Prisma: a field, or an aggregation of a field, with its operator, combined with `AND`, `OR` and `NOT`. Its fields follow the [access policy](page:concepts/security#the-access-policy) like those of a filter, and `_count`, `_avg` and `_sum` take numbers.

```json
{ "by": ["role"], "having": { "age": { "_avg": { "gt": 30 } } } }
```

The [design of Summarize records](page:technical/requirements/use-cases/summarizeRecords) draws the sequence of these requests.
