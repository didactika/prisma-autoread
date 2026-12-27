---
title: Rename reserved parameters
summary: Give the control parameters other names when a column is called fields, sort, count or page.
order: 60
---

**Goal:** use a column name that collides with a control parameter.

**Prerequisites:** `legacy: false`. The 0.x syntax does not know the new names. The list of parameters is in [Keywords](page:reference/keywords).

## Steps

1. Rename them for the whole application, before declaring the endpoints.

   ```ts
   import { Keywords } from '@didactika/prisma-autoread';

   Keywords.configure({ fields: 'select', filter: 'q', limit: 'size' });
   ```

2. Or rename them for one endpoint.

   ```ts
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, keywords: { limit: 'size' } });
   ```

3. Send requests with the new names.

   ```text
   GET /users?q[age][gte]=30&select=id,firstName&size=20
   ```

## Expected result

The request is filtered and the `_links` of the answer use the new names. A column called `fields` is now an ordinary column: `?q[fields][contains]=x`.

The order of precedence is: defaults, then `Keywords.configure`, then the `keywords` of the endpoint. The `$` parameters of OData and the keys of a JSON body are not renamed.
