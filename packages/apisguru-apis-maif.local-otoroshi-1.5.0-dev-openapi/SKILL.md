---
name: apisguru-apis-maif-local-otoroshi-1-5-0-dev-openapi
description: Call the Otoroshi Admin API API (version 1.5.0-dev, 102 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-maif.local-otoroshi-1.5.0-dev-openapi. Use when a task mentions Otoroshi Admin API or operations such as allApiKeys, findAllGlobalAuthModules, createGlobalAuthModule.
---

# Otoroshi Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Otoroshi Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-maif.local-otoroshi-1.5.0-dev-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-maif.local-otoroshi-1.5.0-dev-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://otoroshi-api.oto.tools/`.
4. Authentication: HTTP Basic (`otoroshiauth`).

## Operations (25 of 102 shown)

- `allApiKeys` — `GET /api/apikeys`: Get all api keys
- `findAllGlobalAuthModules` — `GET /api/auths`: Get all global auth. module configs
- `createGlobalAuthModule` — `POST /api/auths`: Create one global auth. module config
- `findGlobalAuthModuleById` — `GET /api/auths/{id}`: Get one global auth. module configs
- `updateGlobalAuthModule` — `PUT /api/auths/{id}`: Update one global auth. module config
- `deleteGlobalAuthModule` — `DELETE /api/auths/{id}`: Delete one global auth. module config
- `patchGlobalAuthModule` — `PATCH /api/auths/{id}`: Update one global auth. module config
- `allCerts` — `GET /api/certificates`: Get all certificates
- `createCert` — `POST /api/certificates`: Create one certificate
- `oneCert` — `GET /api/certificates/{id}`: Get one certificate by id
- `putCert` — `PUT /api/certificates/{id}`: Update one certificate by id
- `deleteCert` — `DELETE /api/certificates/{id}`: Delete one certificate by id
- `patchCert` — `PATCH /api/certificates/{id}`: Update one certificate by id
- `findAllClientValidators` — `GET /api/client-validators`: Get all validation authoritiess
- `createClientValidator` — `POST /api/client-validators`: Create one validation authorities
- `findClientValidatorById` — `GET /api/client-validators/{id}`: Get one validation authorities by id
- `updateClientValidator` — `PUT /api/client-validators/{id}`: Update one validation authorities by id
- `deleteClientValidator` — `DELETE /api/client-validators/{id}`: Delete one validation authorities by id
- `patchClientValidator` — `PATCH /api/client-validators/{id}`: Update one validation authorities by id
- `findAllDataExporters` — `GET /api/data-exporter-configs`: Get all data exporter configs
- `createDataExporterConfig` — `POST /api/data-exporter-configs`: Create a new data exporter config
- `updateBulkDataExporterConfig` — `PUT /api/data-exporter-configs/_bulk`: Update a data exporter configs
- `createBulkDataExporterConfigs` — `POST /api/data-exporter-configs/_bulk`: Create a new data exporter configs
- `deletebulkDataExporterConfig` — `DELETE /api/data-exporter-configs/_bulk`: Delete a data exporter config
- `patchBulkDataExporterConfig` — `PATCH /api/data-exporter-configs/_bulk`: Update a data exporter configs with a diff

## Verify

Run `bun test` inside `packages/apisguru-apis-maif.local-otoroshi-1.5.0-dev-openapi/`.
