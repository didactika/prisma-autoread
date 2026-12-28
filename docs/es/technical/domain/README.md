---
id: DOM
status: draft
origin: code
sourceOfTruth: code
---

# Modelo de dominio

Los términos se definen en el [glosario](./glossary.md).

![Modelo de dominio](./domain-model.svg)

## Reglas de negocio

| ID | Regla | Entidades | Fuente |
| --- | --- | --- | --- |
| RN-001 | Solo se sirven los métodos y rutas declarados | Endpoint, Ruta | `src/config/options-resolver.ts:42` |
| RN-002 | Los adaptadores de entrada incluidos comprueban cada nombre contra el esquema y la política de acceso | Adaptador de entrada, Política de acceso | `src/core/query-builder.ts:773`, `src/input/legacy.adapter.ts:49` |
| RN-003 | Los adaptadores de entrada incluidos limitan el tamaño de página a `maxLimit` | Plan de consulta | `src/core/query-builder.ts:559`, `src/legacy/pagination.middleware.ts:39` |
| RN-004 | Los campos ocultos se quitan de las filas de `list` y `group-by` | Política de acceso, Ruta | `src/routes/list.route.ts:24`, `src/routes/group-by.route.ts:15` |
