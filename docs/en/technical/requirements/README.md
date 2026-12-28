---
id: REQ
status: draft
origin: code
sourceOfTruth: code
---

# Requirements

- [Vision](./vision.md)
- [Actors](./actors.md)
- [Requirements catalogue](./requirements.md)

## Use cases

<!-- use-cases:start -->

4 use cases, 2 actors.

| ID | Use case | Actor | Package | Requirement | Analysis | Design | Implementation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC-001 | [Declare an endpoint](./use-cases/declareEndpoint/README.md) | Developer | Declaration | RF-001 | [analysis](./use-cases/declareEndpoint/README.md#analysis) | [design](./use-cases/declareEndpoint/README.md#design) | [implementation](./use-cases/declareEndpoint/README.md#implementation) | draft |
| UC-002 | [List records](./use-cases/listRecords/README.md) | API client | Reading | RF-002 | [analysis](./use-cases/listRecords/README.md#analysis) | [design](./use-cases/listRecords/README.md#design) | [implementation](./use-cases/listRecords/README.md#implementation) | draft |
| UC-003 | [Summarize records](./use-cases/summarizeRecords/README.md) | API client | Reading | RF-003 | [analysis](./use-cases/summarizeRecords/README.md#analysis) | [design](./use-cases/summarizeRecords/README.md#design) | [implementation](./use-cases/summarizeRecords/README.md#implementation) | draft |
| UC-004 | [Extend an endpoint](./use-cases/extendEndpoint/README.md) | Developer | Declaration | RF-004 | [analysis](./use-cases/extendEndpoint/README.md#analysis) | [design](./use-cases/extendEndpoint/README.md#design) | [implementation](./use-cases/extendEndpoint/README.md#implementation) | draft |

### Use-case diagram

![Use cases](./use-case-overview.svg)

### By actor

#### API client

![API client](./use-cases-apiclient.svg)

#### Developer

![Developer](./use-cases-developer.svg)

<!-- use-cases:end -->

The index is generated from the use-case cards by `index`. Each card is one file with its flows, diagrams, analysis, design, code and tests.
