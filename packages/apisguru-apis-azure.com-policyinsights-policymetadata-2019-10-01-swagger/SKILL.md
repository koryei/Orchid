---
name: apisguru-apis-azure-com-policyinsights-policymetadata-2019-a839a
description: Call the PolicyMetadataClient API (version 2019-10-01, 2 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-policyinsights-policymetadata-2019-10-01-swagger. Use when a task mentions PolicyMetadataClient or operations such as PolicyMetadataList, PolicyMetadataGetResource.
---

# PolicyMetadataClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PolicyMetadataClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-policyinsights-policymetadata-2019-10-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-policyinsights-policymetadata-2019-10-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (2)

- `PolicyMetadataList` — `GET /providers/Microsoft.PolicyInsights/policyMetadata`: Get a list of the policy metadata resources.
- `PolicyMetadataGetResource` — `GET /providers/Microsoft.PolicyInsights/policyMetadata/{resourceName}`: Get policy metadata resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-policyinsights-policymetadata-2019-10-01-swagger/`.
