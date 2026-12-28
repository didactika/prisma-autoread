---
title: Seguridad
summary: Qué comprueba la librería en cada petición, qué protege cada opción de seguridad y qué no.
order: 20
---

La librería construye consultas a la base de datos con lo que envía un cliente. No autentica a nadie, no autoriza por usuario ni limita la frecuencia de peticiones: pon eso delante del endpoint.

## Siempre

- **Comprobación contra el esquema:** los nombres de campos y relaciones se buscan en el esquema de Prisma, sin distinguir mayúsculas. Un nombre desconocido es un `400`.
- **Tipos:** los valores se convierten al tipo de la columna. Un valor que no se puede convertir se pasa a Prisma, y su rechazo se responde con un `400` que no dice nada del modelo.
- **Solo lectura:** ninguna ruta generada escribe datos.
- **Cadenas de consulta:** se leen como máximo 1000 parámetros y 10 niveles de corchetes, y se descartan `__proto__`, `constructor` y `prototype`.

## La política de acceso

Sin la opción `security`, se puede pedir cualquier campo y relación del modelo, y se devuelven todas las columnas.

| Opción | Qué protege | Qué no |
|---|---|---|
| `fields` | Qué campos se pueden filtrar, ordenar, seleccionar, agregar o agrupar | Lo que se devuelve: un campo que no está en la lista sigue llegando en cada fila |
| `relations` | Qué relaciones se pueden recorrer o incluir | Las columnas ni el número de filas de una relación incluida |
| `hidden` | El campo se quita de las filas de `list` y `group-by` y se rechaza en filtros, `having`, órdenes, cursores, `fields`, `distinct` y agregaciones, como si no existiera | No sustituye a `fields` ni a `relations`, que dicen qué se puede pedir |
| `maxDepth` | Cuánto pueden anidarse un filtro, una inclusión o un `having` (12 por defecto) | |
| `strict` | El endpoint no arranca sin una lista `fields` explícita, rechaza `relations: '*'` y no permite ninguna relación que no esté en la lista | |

`fields` y `relations` son listas de nombres que se aplican en todos los niveles: un filtro a través de una relación necesita que el campo del modelo relacionado esté también en `fields`. Ahí no se admiten nombres con puntos. `hidden` sí acepta rutas con puntos.

Las claves ocultas pueden estar dentro de un valor. Una columna JSON con una clave oculta, como `metadata.secret`, solo se filtra a través de un `path` que lleve a un valor legible y no se puede usar en `having`, `distinct` ni `by`, que compararían el valor completo. Un documento compuesto de MongoDB solo se puede comparar entero (`equals`) cuando todo lo que contiene es legible.

Cuando `fields`, `relations` o `hidden` restringen el endpoint, un cursor en forma de objeto admite solo campos legibles con valores simples.

Una petición que la política rechaza:

El [diseño de Listar registros](page:technical/requirements/use-cases/listRecords) la dibuja junto al flujo principal.

La misma política vale para todas las sintaxis incluidas, también la de 0.x. Un adaptador de entrada propio tiene que comprobarla él, por ejemplo con `QueryBuilder.build` y el contexto que recibe. Los campos ocultos se quitan igualmente de las filas de `list` y `group-by`. La caché de planes guarda el plan que devuelve el adaptador, y su clave contiene el método, la ruta, la cadena de consulta y el cuerpo.

## Límites de las comprobaciones

| Lo que pide un cliente | Límite |
|---|---|
| `limit` o `take` | Como máximo `defaults.maxLimit` filas, en todas las sintaxis. Un `limit` negativo es un `400` |
| `group-by` sin `limit` ni `take` | Todos los grupos |
| Una relación a muchos incluida | Todas las filas relacionadas |

## Recomendaciones

1. Pon delante del endpoint la autenticación, la autorización por usuario y la limitación de peticiones.
2. Usa `strict: true` en todo lo público y lista solo lo que el cliente necesita.
3. Pon en `hidden` los hashes de contraseñas, los tokens y las marcas internas, y combínalo con las listas permitidas de `fields` y `relations`.
4. Envía `limit` en las peticiones de `group-by`, con un orden sobre un campo agrupado.
5. Permite una relación a muchos solo cuando su número de filas sea razonable.
6. Baja `maxDepth` (de 4 a 6) salvo que necesites más.
7. Expón solo las rutas y los métodos que uses.
8. Responde con un mensaje genérico a los errores sin `status`: un error de Prisma describe la consulta y el esquema.
9. En un callback `findByFilter`, respeta las restricciones de la consulta que recibes.

[Protege un endpoint](page:guides/protect-an-endpoint) lo aplica paso a paso.
