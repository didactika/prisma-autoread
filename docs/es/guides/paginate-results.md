---
title: Pagina los resultados
summary: Pagina un listado por número o recorre un conjunto grande con un cursor, y sabe cuándo parar.
order: 30
---

**Objetivo:** leer un listado por páginas.

**Requisitos previos:** un endpoint declarado con `legacy: false`, o que admita `QUERY` o `POST`. La sintaxis de URL de 0.x solo pagina por número.

## Páginas por número

1. Pide una página y un tamaño.

   ```text
   GET /users?page=2&limit=20
   ```

2. Sigue el enlace `next` mientras `pagination.hasNext` sea `true`.

**Resultado esperado:** `pagination` contiene `page`, `limit`, `total`, `totalPages`, `hasNext` y `hasPrev`. Una página más allá del final trae `data` vacío.

El tamaño por defecto y el máximo se fijan con `defaults: { limit: 10, maxLimit: 100 }`. Un `limit` o un `take` mayor se recorta a `maxLimit`, y un `limit` negativo es un `400`.

## Cursor

Un `skip` grande es cada vez más lento. Un cursor empieza justo después de una fila conocida.

1. Pide la primera página a partir del id de una fila.

   ```text
   GET /users?limit=20&cursor=42
   ```

2. Lee `pagination.nextCursor` o sigue el enlace `next`.
3. Repite hasta que `nextCursor` no aparezca.

**Resultado esperado:** las filas posteriores a la `42`, con `hasNext: true` y `nextCursor` mientras llegue una página completa. Si el número de filas que quedan es múltiplo exacto del tamaño de página, la última página completa todavía da un cursor, y la petición siguiente devuelve `data` vacío con `hasNext: false`. El siguiente cursor es el `id` de la última fila de la respuesta. Cuando `fields` deja fuera `id`, el endpoint lo lee igualmente para el cursor y no lo devuelve en las filas. Cuando `id` está en `security.hidden`, `cursor=<id>` es un `400`: pagina por número.

> [!NOTE]
> Un cursor es el identificador de una fila, no su posición: `cursor=1` significa «a partir de la fila con id 1». Para «las filas de la 20 a la 40» usa `page` y `limit`.

El cursor se comprueba contra el tipo de la columna id, así que `?cursor=abc` sobre un id numérico es un `400`. Un cursor cuya fila ya no existe devuelve una página vacía. Las respuestas HAL con cursor solo llevan los enlaces `self` y `next`.

Para empezar desde otra columna única, envía `?cursor[uuid]=…`. El `nextCursor` de la respuesta sigue siendo el `id` de la última fila.

Cuando la [política de acceso](page:concepts/security#la-política-de-acceso) restringe el endpoint, la columna del cursor debe ser legible y su valor, simple.
