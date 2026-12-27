---
title: Palabras clave
summary: Los parámetros de consulta reservados que se pueden renombrar, con sus nombres por defecto.
order: 60
---

| Palabra clave | Para qué |
|---|---|
| `filter` | El filtro |
| `sort` | Orden |
| `fields` | Selección de campos |
| `include` | Inclusión de relaciones |
| `page`, `limit` | Paginación por número |
| `cursor` | Paginación por cursor |
| `search` | Búsqueda |
| `distinct` | Campos sin repetir |
| `format` | Formato de salida |
| `count`, `sum`, `avg`, `min`, `max` | Agregaciones |
| `by`, `having` | Group-by |

El nombre por defecto de cada una es la propia palabra clave. Un nombre nuevo en blanco se ignora. No se pueden renombrar `$filter` ni los demás parámetros de OData, ni las claves de un cuerpo JSON. Para renombrarlas, consulta [Renombra los parámetros reservados](page:guides/rename-reserved-parameters).
