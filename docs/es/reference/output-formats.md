---
title: Formatos de salida
summary: Los formatos de un listado, sus tipos de contenido, cómo se elige uno y cómo se convierten los valores.
order: 70
---

| Formato | Tipo de contenido | Forma |
|---|---|---|
| `hal` (por defecto) | `application/json` | `data`, `pagination`, `_links` |
| `plain` | `application/json` | `data`, `meta` |
| `jsonapi` | `application/json` | `data`, `meta`, `links` |
| `csv` | `text/csv; charset=utf-8` | Una cabecera y una línea por fila |

Los formatos se aplican a la ruta `list`.

## Cómo se elige

1. El parámetro `format`, si nombra un formato registrado. Los nombres desconocidos se ignoran. Necesita `legacy: false`.
2. La cabecera `Accept`: `application/vnd.api+json` (`jsonapi`), `text/csv` (`csv`), `application/hal+json` (`hal`).
3. El `output` del endpoint.

## HAL

```json
{
  "data": [{ "id": 1, "firstName": "Alice" }],
  "pagination": { "page": 2, "limit": 10, "total": 25, "totalPages": 3, "hasNext": true, "hasPrev": true },
  "_links": {
    "self": { "href": "https://host/users?page=2&limit=10" },
    "first": { "href": "https://host/users?page=1&limit=10" },
    "last": { "href": "https://host/users?page=3&limit=10" },
    "prev": { "href": "https://host/users?page=1&limit=10" },
    "next": { "href": "https://host/users?page=3&limit=10" }
  }
}
```

Con cursor los enlaces son `self` y `next`, y `pagination` añade `nextCursor`.

## plain

`{ "data": [...], "meta": { "page", "limit", "total", "totalPages", "hasNext", "hasPrev" } }`, más `nextCursor` con cursor.

## JSON:API

```json
{
  "data": [{ "type": "User", "id": 1, "attributes": { "firstName": "Alice" } }],
  "meta": { "page": 1, "limit": 10, "total": 25, "totalPages": 3 },
  "links": { "self": "…", "first": "…", "last": "…", "next": "…" }
}
```

`id` se toma del campo `id` de cada fila, así que inclúyelo en `fields`. Las relaciones se escriben dentro de `attributes`.

## CSV

```text
id,firstName,age
1,Alice,30
2,"Doe, John",25
```

Las columnas son las claves de primer nivel de las filas. Los valores anidados y las fechas se escriben como JSON, así que una fecha conserva sus comillas. Los valores con comillas, comas o saltos de línea se entrecomillan. Un resultado vacío es un cuerpo vacío.

## Valores

`BigInt` pasa a número, o a texto fuera del rango seguro de enteros; `Decimal` pasa a número; las fechas se escriben en ISO 8601; las referencias circulares pasan a `null`.
