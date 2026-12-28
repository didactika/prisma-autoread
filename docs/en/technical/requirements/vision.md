---
id: VIS
status: draft
origin: code
sourceOfTruth: code
---

# Vision

## Problem

Read and search endpoints over Prisma models need filtering, sorting, pagination, access control and output formats for each model.

## Users

The developer who declares the endpoints and the API client that queries them.

## Goals

- One declaration gives a model its read routes.
- The same behaviour on Express, NestJS, Fastify and Hono.
- A client cannot reach what the access policy refuses.

## Out of scope

Writing data, authentication, per-user authorization and rate limiting.
