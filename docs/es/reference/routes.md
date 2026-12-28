---
title: Rutas
summary: Las cuatro rutas, sus caminos, la llamada a Prisma que hace cada una y la forma de su respuesta.
order: 30
---

| Ruta | Llamada a Prisma | Camino por defecto | Respuesta |
|---|---|---|---|
| `list` | `findMany` y `count` | `/` | El [formato de salida](page:reference/output-formats) |
| `count` | `count` | `/count` | `{ "count": 12 }` |
| `aggregate` | `aggregate` | `/aggregate` | `{ "_count": 4, "_avg": { "age": 30.75 } }` |
| `groupBy` | `groupBy` | `/group-by` | `{ "data": [ { "_count": 1, "role": "admin" } ] }` |

Los caminos son relativos al punto donde montas el endpoint. Todas las rutas leen el mismo filtro.

## Declararlas

```ts
routes: ['list', 'count', 'aggregate', 'groupBy']   // default paths
routes: { list: true, count: { path: '/total' } }   // custom paths; false or absent disables
```

Todas las rutas responden a todos los métodos de `methods`. En Express, una petición con otro método pasa al siguiente manejador.

## Parámetros de agregación

| Parámetro | Valor | Rutas |
|---|---|---|
| `sum`, `avg`, `min`, `max` | Campos separados por comas | `aggregate`, `groupBy` |
| `count` | `true` o campos separados por comas | `aggregate`, `groupBy` |
| `by` | Campos separados por comas, obligatorio: sin él la respuesta es un `400` | `groupBy` |
| `having` | Objeto `having` de Prisma, comprobado contra la política de acceso | `groupBy` |

Un cuerpo JSON admite los mismos nombres y también las formas de Prisma `_sum`, `_avg`, `_min`, `_max` (como objetos) y `_count`. Los resultados `BigInt` son números, o texto fuera del rango seguro de enteros, y los `Decimal` son números. Los campos ocultos se quitan de las filas de `group-by`.
