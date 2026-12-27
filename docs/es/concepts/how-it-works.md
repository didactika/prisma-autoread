---
title: Cómo funciona
summary: Los pasos por los que pasa una petición, del framework a la base de datos y de vuelta, y las piezas que intervienen.
order: 10
---

Una declaración con `createAutoRead` construye un endpoint: el modelo, el origen de datos, las rutas, los métodos admitidos y la política de acceso. Al enlazarlo a un framework se registra un manejador por ruta. Los manejadores solo traducen peticiones y respuestas; un único proceso hace el resto, así que todos los frameworks se comportan igual.

![Contenedores: enlaces, controlador, adaptadores de entrada, constructor de consultas, rutas, ejecutor y adaptadores de salida, con Prisma y la base](asset:diagrams/containers.svg)

## El recorrido de una petición

1. El **enlace** con el framework (Express, NestJS, Fastify o Hono) convierte la petición a una forma neutra: método, cadena de consulta analizada, cuerpo, ruta, dirección base y cabeceras.
2. El **controlador** busca el plan de consulta en la caché, si está activada.
3. Si no está, la analiza el primer **adaptador de entrada** que la admite: las sintaxis de URL para `GET`, el cuerpo JSON para `QUERY` y `POST`.
4. El **constructor de consultas** comprueba cada campo y relación contra el esquema de Prisma y la política de acceso, traduce los operadores a los de Prisma y convierte los valores al tipo de su columna. El resultado es un plan neutro con la forma de Prisma.
5. La **ruta** (`list`, `count`, `aggregate` o `group-by`) ejecuta el plan con el delegado de Prisma. `list` obtiene las filas y el total en paralelo con el mismo filtro.
6. En `list`, se quitan de las filas los campos ocultos y el **adaptador de salida** las representa.

El transporte (método HTTP) y la sintaxis de la consulta son independientes: todas las sintaxis producen el mismo plan y todos los formatos de salida leen el mismo resultado.

![Secuencia de una petición de listado que no está en la caché](asset:diagrams/sequence-list.svg)

Con `legacy: true`, el paso 3 ejecuta el middleware de las versiones 0.x, captura los argumentos de Prisma que construye y los comprueba contra la política de acceso.

## Cómo puede terminar una petición

![Estados de una petición dentro del proceso, con todas las formas de rechazarla](asset:diagrams/state.svg)

Una petición se responde con `200`, Express la pasa al siguiente manejador si el endpoint no admite su método, o termina en un error: consulta [Errores](page:reference/errors). En las sintaxis modernas nada llega a la base de datos antes de las comprobaciones del paso 4.

## Términos

| Término | Significado |
|---|---|
| Ruta | Una operación sobre un modelo: listar, contar, agregar o agrupar |
| Adaptador de entrada | Lee una sintaxis y produce un plan de consulta |
| Plan de consulta | Los argumentos de una petición, con la forma de Prisma |
| Adaptador de salida | Representa un resultado en un formato |
| Enlace con el framework | La unión entre un framework y el proceso |
| Política de acceso | Qué se puede pedir, a qué se puede llegar y con cuánta profundidad: la opción `security` |
