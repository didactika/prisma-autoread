---
id: REQ
status: draft
origin: code
sourceOfTruth: code
---

# Requisitos

- [Visión](./vision.md)
- [Actores](./actors.md)
- [Catálogo de requisitos](./requirements.md)

## Casos de uso

<!-- use-cases:start -->

4 casos de uso, 2 actores.

| ID | Caso de uso | Actor | Paquete | Requisito | Análisis | Diseño | Implementación | Estado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC-001 | [Declarar un endpoint](./use-cases/declareEndpoint/README.md) | Desarrollador | Declaración | RF-001 | [análisis](./use-cases/declareEndpoint/README.md#análisis) | [diseño](./use-cases/declareEndpoint/README.md#diseño) | [implementación](./use-cases/declareEndpoint/README.md#implementación) | borrador |
| UC-002 | [Listar registros](./use-cases/listRecords/README.md) | Cliente de la API | Lectura | RF-002 | [análisis](./use-cases/listRecords/README.md#análisis) | [diseño](./use-cases/listRecords/README.md#diseño) | [implementación](./use-cases/listRecords/README.md#implementación) | borrador |
| UC-003 | [Resumir registros](./use-cases/summarizeRecords/README.md) | Cliente de la API | Lectura | RF-003 | [análisis](./use-cases/summarizeRecords/README.md#análisis) | [diseño](./use-cases/summarizeRecords/README.md#diseño) | [implementación](./use-cases/summarizeRecords/README.md#implementación) | borrador |
| UC-004 | [Ampliar un endpoint](./use-cases/extendEndpoint/README.md) | Desarrollador | Declaración | RF-004 | [análisis](./use-cases/extendEndpoint/README.md#análisis) | [diseño](./use-cases/extendEndpoint/README.md#diseño) | [implementación](./use-cases/extendEndpoint/README.md#implementación) | borrador |

### Diagrama de casos de uso

![Casos de uso](./use-case-overview.svg)

### Por actor

#### Cliente de la API

![Cliente de la API](./use-cases-apiclient.svg)

#### Desarrollador

![Desarrollador](./use-cases-developer.svg)

<!-- use-cases:end -->

El índice se genera a partir de las fichas de los casos de uso con `index`. Cada ficha es un fichero con sus flujos, diagramas, análisis, diseño, código y pruebas.
