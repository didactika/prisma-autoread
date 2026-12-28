---
title: Lenguaje de consulta
summary: Filtrado, relaciones, columnas JSON, ordenación, selección, inclusiones, búsqueda y paginación en la sintaxis de corchetes.
order: 40
---

Esta página usa la sintaxis de corchetes de `GET` (`legacy: false`). Un cuerpo JSON usa los mismos nombres y operadores; consulta [Formatos de consulta](page:reference/query-formats) para él y para RSQL y OData.

## Filtrado

```text
GET /users?filter[age][gte]=30
GET /users?filter[firstName]=Alice
GET /users?filter[id][in]=1,2,3
```

Los valores se convierten al tipo de la columna: `Int`, `BigInt`, `Float`, `Decimal`, `Boolean` (`true`, `false`) y `DateTime` (cualquier fecha que JavaScript sepa leer). El texto `null` pasa a ser `null`.

| Operador | Prisma |
|---|---|
| `eq`, `equals` | `equals` |
| `ne`, `not` | `not` |
| `gt`, `gte`, `lt`, `lte` | los mismos |
| `in` | `in` |
| `nin`, `notIn` | `notIn` |
| `contains`, `like` | `contains` |
| `startsWith`, `sw` | `startsWith` |
| `endsWith`, `ew` | `endsWith` |
| `mode` | `mode`, si tu base de datos lo admite |
| `search` | `search`, si tu configuración de Prisma admite búsqueda de texto completo |
| `isNull` | `equals: null` con `true`, `not: null` en otro caso. Solo en columnas que admiten nulos |

Los nombres de operador no distinguen mayúsculas. Un valor suelto es una igualdad.

### Listas

`in` y `notIn` admiten comas. Sin operador, repite el parámetro:

```text
filter[id][in]=1,2
filter[id]=1&filter[id]=2
filter[id][]=1&filter[id][]=2
```

`filter[id]=1,2` no es una lista, y tampoco la forma con índices `filter[id][in][0]=1`.

## Grupos lógicos

```text
GET /users?filter[or][0][active]=true&filter[or][1][age][lt]=18
→ { OR: [ { active: true }, { age: { lt: 18 } } ] }

GET /users?filter[not][active]=true
→ { NOT: { active: true } }
```

`and`, `or`, `not` y sus formas en mayúsculas se pueden anidar.

## Relaciones

```text
filter[posts][title][startsWith]=Hello
→ { posts: { some: { title: { startsWith: 'Hello' } } } }

filter[posts][none][published]=false
filter[customer][email][contains]=@corp
filter[customer][is][email][contains]=@corp
```

Un filtro suelto sobre una relación a muchos se envuelve en `some`; una relación a uno se anida tal cual. Los operadores son `some`, `every`, `none`, `is` e `isNot`, y cada uno recibe un objeto de filtro. Con Prisma 7 el `some` automático no ocurre: consulta [Compatibilidad](page:reference/compatibility#prisma).

## Documentos embebidos (MongoDB)

Un bloque `type` de un esquema de MongoDB se filtra como una relación, y el envoltorio se añade solo:

```prisma
type Program {
  shortname String
  subjects  Subject[]
}

type Subject {
  type String
}
```

```text
filter[program][shortname]=MAT
→ { program: { is: { shortname: 'MAT' } } }

filter[program][subjects][type]=lab
→ { program: { is: { subjects: { some: { type: 'lab' } } } } }
```

| Forma | Operadores |
|---|---|
| Un documento | `is`, `isNot`, `equals`, `isSet` |
| Lista de documentos | `some`, `every`, `none`, `equals`, `isEmpty`, `isSet` |

Escribe el operador cuando necesites otro, como `filter[program][isNot][shortname]=MAT`. `fields=program` selecciona el documento entero, e `include=program` no hace nada porque los documentos siempre llegan con la fila. Esto se aplica a Prisma 5 y 6. `equals` compara el documento entero y se rechaza cuando parte de él [no es legible](page:concepts/security#la-política-de-acceso).

Un valor `@db.ObjectId` que no tenga 24 caracteres hexadecimales es un `400` con Prisma 6.

## Columnas JSON

```text
filter[metadata][path]=theme&filter[metadata][equals]=dark
filter[metadata][path]=address.city&filter[metadata][string_contains]=Vig
```

La ruta es un texto separado por puntos, o un parámetro repetido `filter[metadata][path][]=address`. No uses índices (`path[0]`). La librería la escribe en la [sintaxis de tu base de datos](page:reference/configuration#sintaxis-de-la-ruta-json). El texto que parece un número o un booleano se convierte.

Cuando una clave de la columna está en `security.hidden`, el filtro necesita un `path` que lleve a un valor legible.

## Ordenación

```text
sort=-createdAt,lastName   → orderBy: [{ createdAt: 'desc' }, { lastName: 'asc' }]
```

Solo campos del modelo. Sin `sort` se aplica el [valor por defecto](page:reference/configuration#defaults).

## Selección, inclusiones y distinct

```text
fields=id,firstName,email    → select
include=posts[comments]      → include, nested
distinct=email               → distinct
```

Un `fields` vacío no selecciona nada en particular, como si no estuviera. `fields` no admite relaciones. Prisma no permite `select` junto con `include`, así que cuando se dan los dos gana `fields`. No se admite `include=*`. Una relación a muchos incluida trae todas sus filas. `total` cuenta las filas que cumplen el filtro, sin `distinct`.

## Búsqueda

```text
search=alice
```

Un `OR` de `contains` sobre los campos de `searchable`, combinado con el filtro mediante `AND`.

## Paginación

| Parámetro | Significado |
|---|---|
| `page` | Número de página, desde 1 |
| `limit` | Tamaño de página. 10 por defecto, con máximo `maxLimit` (100 por defecto). Un valor negativo es un `400` |
| `cursor` | Identificador de la fila a partir de la cual empezar. `cursor[uuid]=…` usa otra columna única |

Un valor que no es un número entero es un `400`, y uno vacío se ignora. Consulta [Pagina los resultados](page:guides/paginate-results).

## Límites

Se leen como máximo 1000 parámetros, y un parámetro con más de 10 niveles de corchetes se ignora sin error.
