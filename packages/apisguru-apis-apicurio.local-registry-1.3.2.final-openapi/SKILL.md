---
name: apisguru-apis-apicurio-local-registry-1-3-2-final-openapi
description: Call the Apicurio Registry API API (version 1.3.2.Final, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apicurio.local-registry-1.3.2.final-openapi. Use when a task mentions Apicurio Registry API or operations such as listArtifacts, createArtifact, getLatestArtifact.
---

# Apicurio Registry API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Apicurio Registry API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apicurio.local-registry-1.3.2.final-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apicurio.local-registry-1.3.2.final-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://apicurio.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 33 shown)

- `listArtifacts` — `GET /artifacts`: List all artifact IDs
- `createArtifact` — `POST /artifacts`: Create artifact
- `getLatestArtifact` — `GET /artifacts/{artifactId}`: Get latest artifact
- `updateArtifact` — `PUT /artifacts/{artifactId}`: Update artifact
- `deleteArtifact` — `DELETE /artifacts/{artifactId}`: Delete artifact
- `getArtifactMetaData` — `GET /artifacts/{artifactId}/meta`: Get artifact metadata
- `updateArtifactMetaData` — `PUT /artifacts/{artifactId}/meta`: Update artifact metadata
- `getArtifactMetaDataByContent` — `POST /artifacts/{artifactId}/meta`: Get artifact metadata by content
- `listArtifactRules` — `GET /artifacts/{artifactId}/rules`: List artifact rules
- `createArtifactRule` — `POST /artifacts/{artifactId}/rules`: Create artifact rule
- `deleteArtifactRules` — `DELETE /artifacts/{artifactId}/rules`: Delete artifact rules
- `getArtifactRuleConfig` — `GET /artifacts/{artifactId}/rules/{rule}`: Get artifact rule configuration
- `updateArtifactRuleConfig` — `PUT /artifacts/{artifactId}/rules/{rule}`: Update artifact rule configuration
- `deleteArtifactRule` — `DELETE /artifacts/{artifactId}/rules/{rule}`: Delete artifact rule
- `updateArtifactState` — `PUT /artifacts/{artifactId}/state`: Update artifact state
- `testUpdateArtifact` — `PUT /artifacts/{artifactId}/test`: Test update artifact
- `listArtifactVersions` — `GET /artifacts/{artifactId}/versions`: List artifact versions
- `createArtifactVersion` — `POST /artifacts/{artifactId}/versions`: Create artifact version
- `getArtifactVersion` — `GET /artifacts/{artifactId}/versions/{version}`: Get artifact version
- `getArtifactVersionMetaData` — `GET /artifacts/{artifactId}/versions/{version}/meta`: Get artifact version metadata
- `updateArtifactVersionMetaData` — `PUT /artifacts/{artifactId}/versions/{version}/meta`: Update artifact version metadata
- `deleteArtifactVersionMetaData` — `DELETE /artifacts/{artifactId}/versions/{version}/meta`: Delete artifact version metadata
- `updateArtifactVersionState` — `PUT /artifacts/{artifactId}/versions/{version}/state`: Update artifact version state
- `getArtifactByGlobalId` — `GET /ids/{globalId}`: Get artifact by global ID
- `getArtifactMetaDataByGlobalId` — `GET /ids/{globalId}/meta`: Get global artifact metadata

## Verify

Run `bun test` inside `packages/apisguru-apis-apicurio.local-registry-1.3.2.final-openapi/`.
