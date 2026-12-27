---
title: Protect an endpoint
summary: Restrict what clients can ask for and keep sensitive columns out of every response.
order: 10
---

**Goal:** an endpoint that only answers about the fields you list and never returns sensitive ones.

**Prerequisites:** a declared endpoint, as in [First use](page:getting-started/first-use). Read [Security](page:concepts/security) for what each option covers.

## Steps

1. List what clients may ask for, and name the relations they may reach. The list of fields covers the fields of those relations too.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       legacy: false,
       security: {
           strict: true,
           fields: ['id', 'firstName', 'role', 'published'],
           relations: ['posts'],
       },
   }).applyTo(users);
   ```

2. Add the columns that must never leave the server to `hidden`. A bare name applies to the model of the endpoint; a dotted one reaches into a relation or a MongoDB composite type.

   ```ts
   security: {
       strict: true,
       fields: ['id', 'firstName', 'role', 'published'],
       relations: ['posts'],
       hidden: ['password', 'resetToken', 'posts.draftNotes'],
   }
   ```

3. Lower the nesting limit.

   ```ts
   security: { maxDepth: 4 }
   ```

4. Answer only errors with a `status` with their message.

   ```ts
   app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
       res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Internal Server Error' });
   });
   ```

5. Restart and try requests that must fail.

## Expected result

| Request | Answer |
|---|---|
| `filter[email][contains]=@` | `400` `Cannot filter by field 'email' (not allowed)` |
| `filter[password]=x` or `sort=password` | `400` `Unknown field 'password' on User. …` |
| `fields=id,email` | `400` `Cannot select field 'email' (not allowed)` |
| `GET /users` | `200`, and no row has a `password` key |

A wrong strict configuration stops the application at startup:

| Configuration | Message |
|---|---|
| `{ strict: true }` or `fields: '*'` | ``createAutoRead: `security.strict` requires an explicit `security.fields` allow-list`` |
| `relations: '*'` | ``createAutoRead: `security.strict` does not allow `security.relations: "*"` `` |

Put authentication and authorization in front of the endpoint. Row limits for `group-by` and included relations are in [Limits of the checks](page:concepts/security#limits-of-the-checks).
