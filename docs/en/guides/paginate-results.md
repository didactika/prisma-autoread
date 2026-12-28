---
title: Paginate results
summary: Page a list by number or follow a cursor through a large set, and know when to stop.
order: 30
---

**Goal:** read a list in pages.

**Prerequisites:** a declared endpoint with `legacy: false`, or one that accepts `QUERY` or `POST`. The 0.x URL syntax supports pages by number only.

## Pages by number

1. Ask for a page and a size.

   ```text
   GET /users?page=2&limit=20
   ```

2. Follow the `next` link while `pagination.hasNext` is `true`.

**Expected result:** `pagination` holds `page`, `limit`, `total`, `totalPages`, `hasNext` and `hasPrev`. A page past the end has an empty `data`.

Set the default and the largest size with `defaults: { limit: 10, maxLimit: 100 }`. A larger `limit` or `take` is cut to `maxLimit`, and a negative `limit` is a `400`.

## Cursor

A large `skip` gets slower as it grows. A cursor starts after a known row instead.

1. Ask for the first page after a row id.

   ```text
   GET /users?limit=20&cursor=42
   ```

2. Read `pagination.nextCursor`, or follow the `next` link.
3. Repeat until `nextCursor` is absent.

**Expected result:** rows after the row `42`, `hasNext: true` and `nextCursor` while a full page comes back. When the number of rows left is an exact multiple of the page size, the last full page still gives a cursor, and the request that follows it returns an empty `data` with `hasNext: false`. The next cursor is the `id` of the last row of the answer. When `fields` leaves `id` out, the endpoint still reads it for the cursor and does not return it in the rows. When `id` is in `security.hidden`, `cursor=<id>` is a `400`: page by number.

> [!NOTE]
> A cursor is a row identifier, not a row number: `cursor=1` means "after the row whose id is 1". For "rows 20 to 40" use `page` and `limit`.

The cursor is checked against the type of the id column, so `?cursor=abc` on a numeric id is a `400`. A cursor whose row no longer exists returns an empty page. Cursor answers in HAL carry only the `self` and `next` links.

To start from another unique column, send `?cursor[uuid]=…`. The `nextCursor` of the answer is still the `id` of the last row.

When the [access policy](page:concepts/security#the-access-policy) restricts the endpoint, the column of the cursor must be readable and its value a plain one.
