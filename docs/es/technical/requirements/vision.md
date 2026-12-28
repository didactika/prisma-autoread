---
id: VIS
status: draft
origin: code
sourceOfTruth: code
---

# Visión

## Problema

Los endpoints de lectura y búsqueda sobre modelos de Prisma necesitan filtrado, ordenación, paginación, control de acceso y formatos de salida para cada modelo.

## Usuarios

El desarrollador que declara los endpoints y el cliente de la API que los consulta.

## Objetivos

- Una sola declaración da a un modelo sus rutas de lectura.
- El mismo comportamiento en Express, NestJS, Fastify y Hono.
- Un cliente no puede alcanzar lo que la política de acceso rechaza.

## Fuera del alcance

Escribir datos, autenticación, autorización por usuario y limitación de peticiones.
