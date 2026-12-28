---
id: RQ
status: draft
origin: code
sourceOfTruth: code
---

# Catálogo de requisitos

## Funcionales

| ID | Requisito | Prioridad | Origen | Confirmado por | Casos de uso |
| --- | --- | --- | --- | --- | --- |
| RF-001 | Declarar las rutas de lectura de un modelo y enlazarlas a un framework | Alta | código | `src/auto-read.ts:65` | `declareEndpoint()` |
| RF-002 | Listar los registros que cumplen una consulta, paginados y en el formato elegido | Alta | código | `src/routes/list.route.ts:12` | `listRecords()` |
| RF-003 | Contar, agregar y agrupar los registros | Media | código | `src/routes/route-registry.ts:13` | `summarizeRecords()` |
| RF-004 | Añadir adaptadores de entrada y de salida a un endpoint | Baja | código | `src/output/output-registry.ts:7` | `extendEndpoint()` |

## No funcionales

| ID | Atributo de calidad | Requisito | Medida | Prioridad |
| --- | --- | --- | --- | --- |
| RNF-001 | Integridad | Las rutas generadas solo leen | 0 operaciones de escritura: solo se llama a `findMany`, `count`, `aggregate`, `groupBy` o a la función | Alta |
| RNF-002 | Robustez | La cadena de consulta está acotada | 1000 parámetros y 10 niveles de corchetes | Media |

## Reglas de negocio

Las reglas están en el [modelo de dominio](../domain/README.md).
