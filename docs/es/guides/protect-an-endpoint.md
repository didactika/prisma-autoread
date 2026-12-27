---
title: Protege un endpoint
summary: Limita lo que los clientes pueden pedir y deja fuera de todas las respuestas las columnas sensibles.
order: 10
---

**Objetivo:** un endpoint que solo responde sobre los campos que tú indicas y nunca devuelve los sensibles.

**Requisitos previos:** un endpoint declarado, como en [Primer uso](page:getting-started/first-use). En [Seguridad](page:concepts/security) se explica qué cubre cada opción.

## Pasos

1. Indica qué pueden pedir los clientes y nombra las relaciones a las que pueden llegar. La lista de campos cubre también los de esas relaciones.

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

2. Añade a `hidden` las columnas que nunca deben salir del servidor. Un nombre suelto se aplica al modelo del endpoint; uno con puntos entra en una relación o en un tipo compuesto de MongoDB.

   ```ts
   security: {
       strict: true,
       fields: ['id', 'firstName', 'role', 'published'],
       relations: ['posts'],
       hidden: ['password', 'resetToken', 'posts.draftNotes'],
   }
   ```

3. Baja el límite de anidamiento.

   ```ts
   security: { maxDepth: 4 }
   ```

4. Devuelve el mensaje solo de los errores que tengan `status`.

   ```ts
   app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
       res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Internal Server Error' });
   });
   ```

5. Reinicia y prueba peticiones que deban fallar.

## Resultado esperado

| Petición | Respuesta |
|---|---|
| `filter[email][contains]=@` | `400` `Cannot filter by field 'email' (not allowed)` |
| `filter[password]=x` o `sort=password` | `400` `Unknown field 'password' on User. …` |
| `fields=id,email` | `400` `Cannot select field 'email' (not allowed)` |
| `GET /users` | `200`, y ninguna fila tiene la clave `password` |

Una configuración estricta incorrecta detiene la aplicación al arrancar:

| Configuración | Mensaje |
|---|---|
| `{ strict: true }` o `fields: '*'` | ``createAutoRead: `security.strict` requires an explicit `security.fields` allow-list`` |
| `relations: '*'` | ``createAutoRead: `security.strict` does not allow `security.relations: "*"` `` |

Pon la autenticación y la autorización delante del endpoint. Los límites de filas de `group-by` y de las relaciones incluidas están en [Límites de las comprobaciones](page:concepts/security#límites-de-las-comprobaciones).
