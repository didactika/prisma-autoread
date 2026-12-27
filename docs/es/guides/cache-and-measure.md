---
title: Cachea los planes de consulta y mide las peticiones
summary: Ahorra el análisis de las peticiones repetidas e informa del tiempo que tarda cada una.
order: 90
---

**Objetivo:** menos trabajo en las peticiones repetidas y tiempos en tus métricas.

**Requisitos previos:** un endpoint declarado.

## Pasos

1. Activa la caché. `true` guarda 500 planes y descarta el usado hace más tiempo.

   ```ts
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, cache: true }); // or cache: { max: 2000 }
   ```

2. Añade el gancho de telemetría. Se llama después de cada petición correcta.

   ```ts
   createAutoRead({
       model: 'User',
       delegate: prisma.user,
       onQuery: ({ route, format, method, parseMs, execMs, cacheHit }) => {
           console.log(route, method, format, parseMs, execMs, cacheHit);
       },
   });
   ```

## Resultado esperado

La segunda de dos peticiones idénticas informa `cacheHit: true`.

| Campo | Significado |
|---|---|
| `route` | `list`, `count`, `aggregate` o `groupBy` |
| `format` | El formato de salida elegido |
| `method` | Método HTTP |
| `parseMs` | Tiempo en producir el plan de consulta |
| `execMs` | Tiempo en la base de datos más la representación |
| `cacheHit` | Si el plan salió de la caché |

Solo se cachea el plan de consulta, nunca los resultados: cada petición consulta la base de datos. La clave contiene el método, la ruta, la cadena de consulta y el cuerpo.

## Para que las consultas sigan siendo baratas

- Indexa los campos por los que dejas filtrar y ordenar.
- Pide `fields` cuando el cliente solo necesite algunas columnas.
- Usa `count`, `aggregate` o `group-by` en lugar de traer filas y reducirlas en Node.js.
- Usa un [cursor](page:guides/paginate-results#cursor) para paginar muy lejos.
