---
title: Cuenta, agrega y agrupa
summary: Añade las rutas count, aggregate y group-by y pide totales, medias y grupos.
order: 40
---

**Objetivo:** totales y grupos sin traer las filas.

**Requisitos previos:** una declaración con `delegate` (no `findByFilter`). Los parámetros como `avg` o `by` en la URL necesitan `legacy: false`; en un cuerpo funcionan en ambos casos.

## Pasos

1. Activa las rutas.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       legacy: false,
       routes: ['list', 'count', 'aggregate', 'groupBy'],
   }).applyTo(users);
   ```

2. Cuenta con el mismo filtro que el listado.

   ```text
   GET /users/count?filter[active]=true      → { "count": 12 }
   ```

3. Agrega. `sum`, `avg`, `min` y `max` reciben una lista de campos; `count` recibe `true` o una lista de campos.

   ```text
   GET /users/aggregate?avg=age&count=true&filter[active]=true
   → { "_count": 4, "_avg": { "age": 30.75 } }
   ```

4. Agrupa. `by` es obligatorio.

   ```text
   GET /users/group-by?by=role
   → { "data": [ { "_count": 1, "role": "admin" }, { "_count": 4, "role": "user" } ] }
   ```

5. Pagina un group-by con `limit`. Sin orden, los grupos se ordenan por los campos de `by`; si ordenas, ha de ser por esos campos. `limit` y `take` se recortan a `defaults.maxLimit`.

   ```text
   GET /users/group-by?by=role&sort=role&limit=10
   ```

## Resultado esperado

- `aggregate` sin ninguna agregación responde `{ "_count": n }`.
- `group-by` incluye siempre `_count` y no aplica tamaño de página por defecto. Solo ordena por los campos de `by` cuando se pagina sin orden.
- Estas rutas ignoran el formato de salida.

`having` usa la forma de Prisma: un campo, o una agregación de un campo, con su operador, combinados con `AND`, `OR` y `NOT`. Sus campos siguen la [política de acceso](page:concepts/security#la-política-de-acceso) igual que los de un filtro, y `_count`, `_avg` y `_sum` reciben números.

```json
{ "by": ["role"], "having": { "age": { "_avg": { "gt": 30 } } } }
```

El [diseño de Resumir registros](page:technical/requirements/use-cases/summarizeRecords) dibuja la secuencia de estas peticiones.
