---
title: Renombra los parámetros reservados
summary: Da otro nombre a los parámetros de control cuando una columna se llama fields, sort, count o page.
order: 60
---

**Objetivo:** usar un nombre de columna que choca con un parámetro de control.

**Requisitos previos:** `legacy: false`. La sintaxis 0.x no conoce los nombres nuevos. La lista de parámetros está en [Palabras clave](page:reference/keywords).

## Pasos

1. Renómbralos para toda la aplicación, antes de declarar los endpoints.

   ```ts
   import { Keywords } from '@didactika/prisma-autoread';

   Keywords.configure({ fields: 'select', filter: 'q', limit: 'size' });
   ```

2. O renómbralos para un solo endpoint.

   ```ts
   createAutoRead({ model: 'User', delegate: prisma.user, legacy: false, keywords: { limit: 'size' } });
   ```

3. Envía las peticiones con los nombres nuevos.

   ```text
   GET /users?q[age][gte]=30&select=id,firstName&size=20
   ```

## Resultado esperado

La petición se filtra y los `_links` de la respuesta usan los nombres nuevos. Una columna llamada `fields` pasa a ser una columna normal: `?q[fields][contains]=x`.

El orden de precedencia es: valores por defecto, después `Keywords.configure` y después `keywords` del endpoint. No se renombran los parámetros `$` de OData ni las claves de un cuerpo JSON.
