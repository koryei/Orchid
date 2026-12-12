---
name: apisguru-apis-googleapis-com-securitycenter-v1beta2-openapi
description: Call the Security Command Center API API (version v1beta2, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-securitycenter-v1beta2-openapi. Use when a task mentions Security Command Center API or operations such as securitycenter.projects.locations.clusters.getContainerThreatDetectionSettings, securitycenter.projects.locations.clusters.updateContainerThreatDetectionSettings, securitycenter.projects.webSecurityScannerSettings.calculate.
---

# Security Command Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Command Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-securitycenter-v1beta2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-securitycenter-v1beta2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://securitycenter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `securitycenter.projects.locations.clusters.getContainerThreatDetectionSettings` — `GET /v1beta2/{name}`: Get the ContainerThreatDetectionSettings resource.
- `securitycenter.projects.locations.clusters.updateContainerThreatDetectionSettings` — `PATCH /v1beta2/{name}`: Update the ContainerThreatDetectionSettings resource.
- `securitycenter.projects.webSecurityScannerSettings.calculate` — `GET /v1beta2/{name}:calculate`: Calculates the effective WebSecurityScannerSettings based on its level in the resource hierarchy…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-securitycenter-v1beta2-openapi/`.
