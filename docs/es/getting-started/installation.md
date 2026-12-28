---
title: Instalación
summary: Qué necesita tu aplicación, cómo instalar la librería, cómo actualizarla y cómo quitarla.
order: 10
---

## Requisitos

| Qué | Notas |
|---|---|
| Node.js 20 o posterior | |
| `@prisma/client` 5 o posterior | Con un cliente generado por el generador `prisma-client-js`. La librería lee el esquema de `Prisma.dmmf` de ese paquete |
| `express` 4 o posterior | Solo para aplicaciones Express. Opcional: lo carga el enlace con Express, en los endpoints que admiten `QUERY` o `POST` |
| Aplicaciones NestJS | `@nestjs/common`, `@nestjs/core`, `reflect-metadata` y `rxjs`. `@nestjs/swagger` es opcional |

## Instalar

1. Instala la librería y sus dependencias par (peer dependencies). Omite `express` si no lo usas.

   ```bash
   npm install @didactika/prisma-autoread @prisma/client express
   ```

2. Genera el cliente de Prisma. Vuelve a hacerlo después de cada cambio en `schema.prisma`.

   ```bash
   npx prisma generate
   ```

Los proyectos TypeScript sin Express no necesitan `@types/express`. Sin él, los tipos de Express que nombran los middlewares 0.x se leen como `any`.

**Resultado esperado:** `import { createAutoRead } from '@didactika/prisma-autoread'` se resuelve. El paquete incluye CommonJS, módulos ES y declaraciones de TypeScript.

## Actualizar

```bash
npm install @didactika/prisma-autoread@latest
```

Lee antes el [registro de cambios](https://github.com/didactika/prisma-autoread/blob/main/CHANGELOG.md) y, si vienes de una versión anterior, [Compatibilidad](page:reference/compatibility#actualizar).

## Quitar

```bash
npm uninstall @didactika/prisma-autoread
```

Después borra las declaraciones `createAutoRead` o `AutoReadModule`. La librería no crea tablas ni guarda datos.
