---
title: Configuración
summary: Todas las opciones de createAutoRead con su valor por defecto, los objetos defaults y security y el origen de datos.
order: 20
---

## Opciones

| Opción | Por defecto | Descripción |
|---|---|---|
| `model` | obligatoria | Nombre del modelo de Prisma, como `'User'` |
| `delegate` | | Delegado del modelo, como `prisma.user`. Necesario para `aggregate` y `group-by` |
| `findByFilter` | | Callback en lugar de `delegate`. Hace falta una de las dos |
| `methods` | `['GET']` | `GET`, `QUERY`, `POST` |
| `routes` | `['list']` | Consulta [Rutas](page:reference/routes) |
| `output` | `'hal'` | [Formato de salida](page:reference/output-formats) por defecto |
| `legacy` | `true` | `true` lee la sintaxis de URL de 0.x; `false`, las modernas |
| `formats` | `['query', 'rsql', 'odata']` | Sintaxis de URL admitidas con `legacy: false` |
| `searchable` | `[]` | Campos en los que busca el parámetro de búsqueda. Sin ninguno, las sintaxis modernas ignoran `search`. Los campos ocultos se quitan |
| `defaults` | ver abajo | Tamaño de página y orden |
| `security` | todo permitido | Ver abajo |
| `keywords` | nombres globales | Consulta [Palabras clave](page:reference/keywords) |
| `provider` | detectado | Proveedor de la base de datos, para la sintaxis de rutas JSON |
| `jsonPathSyntax` | según el proveedor | `'array'` o `'string'` |
| `cache` | desactivada | `true` (500 planes) o `{ max }` |
| `onQuery` | | Callback de telemetría |
| `basePathPrefix` | ninguno | Prefijo de los enlaces generados. Express lo inserta antes de la ruta de montaje. NestJS lo añade si la ruta de montaje no empieza ya por él. Fastify y Hono lo usan como ruta de montaje completa, que si no toman de la ruta de la petición |

Sin `model`, o sin `delegate` ni `findByFilter`, `createAutoRead` lanza un error.

## `defaults`

```ts
defaults: { limit: 10, maxLimit: 100, sort: 'id', order: 'asc' }
```

`limit` es el tamaño de página cuando el cliente no envía ninguno. `maxLimit` recorta el `limit` y el `take` de un cliente en todas las sintaxis, incluida la de 0.x; un `limit` negativo es un `400`. `sort` y `order` se aplican cuando no se pide orden, y se omiten si el modelo no tiene ese campo. Con `legacy: true`, las peticiones por URL ignoran `limit`, `sort` y `order` de `defaults` y usan `10`, `id` y `asc`; `maxLimit` también se les aplica.

## `security`

| Clave | Por defecto | Descripción |
|---|---|---|
| `fields` | `'*'` | Nombres que se pueden filtrar, ordenar, seleccionar, agregar o agrupar |
| `relations` | `'*'` (`[]` con `strict`) | Nombres que se pueden recorrer o incluir |
| `hidden` | ninguno | Campos que se quitan de las filas de `list` y `group-by` y se rechazan en las peticiones. Las rutas con puntos llegan a relaciones, tipos compuestos y claves JSON |
| `maxDepth` | `12` | Límite de anidamiento de filtros, inclusiones y `having` |
| `strict` | `false` | Exige `fields` y rechaza `relations: '*'` |

Los nombres se comparan sin distinguir mayúsculas. Consulta [Seguridad](page:concepts/security).

## Origen de datos

Con `delegate` están disponibles todas las rutas. Con `findByFilter` solo funcionan `list` y `count`, y la consulta la hace el callback:

```ts
createAutoRead({
    model: 'User',
    findByFilter: async ({ where, include, orderBy, take, skip }) => {
        const [data, total] = await Promise.all([
            prisma.user.findMany({ where, include, orderBy, take, skip }),
            prisma.user.count({ where }),
        ]);
        return { data, total };
    },
});
```

El callback puede devolver `{ data, total }` o un array. Devuelve `total`: la ruta `count` lo toma de ahí. En las sintaxis modernas el argumento puede llevar además `select`, `distinct` y `cursor`.

## Sintaxis de la ruta JSON

| Sintaxis | Ruta que se envía a Prisma | Se elige para |
|---|---|---|
| `array` | `['a', 'b']` | Todos los proveedores salvo los de abajo, y cuando no se detecta ninguno |
| `string` | `'$.a.b'` | `mysql`, `mariadb` |

El proveedor se lee del cliente de Prisma del delegado. SQLite recibe las rutas como texto pero no está en la lista: ponle `jsonPathSyntax: 'string'`. La sintaxis de URL de 0.x usa siempre `array`. Qué bases de datos pueden filtrar JSON depende de Prisma.
