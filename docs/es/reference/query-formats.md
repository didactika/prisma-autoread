---
title: Formatos de consulta
summary: Las sintaxis RSQL, OData, cuerpo JSON y 0.x, y cómo se elige una para cada petición.
order: 50
---

## Qué sintaxis lee una petición

| Petición | Sintaxis |
|---|---|
| `QUERY` o `POST` con cuerpo JSON | Cuerpo JSON |
| `GET` con `legacy: true` | 0.x |
| `GET` en el que `filter` es un texto | RSQL |
| `GET` con `$filter`, `$orderby` o `$select` | OData |
| Cualquier otro `GET` | [Sintaxis de corchetes](page:reference/query-language) |

`formats: ['query', 'rsql']` restringe las sintaxis de URL. Deja `query`: sin ella, una petición sin filtro no tiene quien la lea y responde `501`.

## RSQL

```text
filter=age=ge=30;name==Al*          age >= 30 AND name starts with 'Al'
filter=active==true,age=lt=18       active OR age < 18
filter=(a==1,b==2);c==3             (a OR b) AND c
filter=role=in=(admin,editor)       role in the list
filter=posts.title==Hello*          through a relation
```

| Símbolo | Significado |
|---|---|
| `;` | AND, precede a OR |
| `,` | OR |
| `==`, `!=` | igual, distinto |
| `=gt=`, `=ge=`, `=lt=`, `=le=` | comparaciones |
| `=in=(…)`, `=out=(…)` | in, notIn |
| `=like=` | contiene |
| `*` en `==` | `Al*` empieza por, `*ce` termina en, `*x*` contiene |

Los valores pueden ir entre `"` o `'`. Los demás parámetros (`sort`, `fields`, `page`, etc.) funcionan como en la sintaxis de corchetes.

## OData

```text
$filter=age gt 30 and startswith(name,'Al')
$filter=not (age lt 18) or campus/uuid eq 'A'
$orderby=age desc,name&$select=id,name&$top=20&$skip=40
```

Una parte de OData v4: `eq ne gt ge lt le`, `and or not`, paréntesis y `contains`, `startswith`, `endswith` con un campo y un valor. Pon entre comillas los textos y las fechas; no se admiten números negativos.

Una petición se lee como OData solo si lleva `$filter`, `$orderby` o `$select`. `$top`, `$skip` y `$search` funcionan junto con alguno de ellos. En una petición OData se ignoran `limit`, `page`, `sort`, `include` y los demás parámetros, salvo `format`.

## Cuerpo JSON

```json
{
  "where": { "age": { "gte": 30 }, "OR": [{ "active": true }, { "age": { "lt": 18 } }] },
  "orderBy": [{ "createdAt": "desc" }],
  "select": { "id": true, "firstName": true },
  "distinct": ["email"],
  "cursor": 42,
  "page": 1,
  "limit": 20,
  "search": "alice"
}
```

| Clave | Notas |
|---|---|
| `where` | Operadores como en el [lenguaje de consulta](page:reference/query-language). `AND` y `OR` son listas, `NOT` es un objeto. No se admite `{ "is": null }` en una relación |
| `orderBy` | Una lista de objetos, o un objeto; varios campos en un objeto se aplican en orden. Un campo admite `asc` o `desc`, en mayúsculas o minúsculas, o `{ "sort": "asc", "nulls": "last" }` (`first` o `last`, para columnas anulables) |
| `select` | Campos escalares a `true` |
| `include` | `{ "posts": { "comments": true } }`, sin clave `include` anidada |
| `page`, `limit`, `skip`, `take` | Números enteros, o texto que contenga uno. `limit` y `take` se recortan a `maxLimit`; un `take` negativo pagina hacia atrás y un `limit` negativo es un `400` |
| `search`, `distinct`, `cursor` | Como en la URL |
| `by`, `having` | [Group-by](page:guides/aggregate-and-group) |
| `sum`, `avg`, `min`, `max`, `count` | También `_sum`, `_avg`, `_min`, `_max`, `_count` |

El cuerpo no son los argumentos de `findMany` de Prisma: las demás claves se ignoran.

## La sintaxis 0.x

Con `legacy: true`, el valor por defecto, las URL mantienen la sintaxis de las versiones 0.x:

| Petición | Significado |
|---|---|
| `?age=30` | igualdad |
| `?firstName[LIKE]=al` | contiene (también `EXACT`, `STARTS_WITH`, `ENDS_WITH`) |
| `?campus[uuid]=A` | campo de una relación a uno |
| `?or[g1][firstName]=Alice&or[g1][lastName]=Jones` | grupo OR; `and[…]` igual |
| `?metadata[theme]=dark` | valor dentro de una columna JSON |
| `?search=`, `?include=` (también `*`), `?page=`, `?limit=`, `?sort=`, `?order=` | controles; `limit` se recorta a `maxLimit` y no puede ser negativo |

Lo que no tiene: filtros a través de relaciones a muchos, `fields`, `distinct`, `cursor`, `format`, los parámetros de agregación, las palabras clave renombradas y los `limit`, `sort` y `order` de `defaults`. Sus filtros JSON envían siempre la ruta como lista, así que fallan en MySQL y SQLite. No repitas un campo dentro de un grupo. La política de seguridad también se le aplica.

Un cuerpo `QUERY` o `POST` se lee igual con `legacy: true` o `false`.
