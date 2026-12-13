---
name: apisguru-apis-azure-com-security-assessmentmetadata-2019-0-6c0e7
description: Call the Security Center API (version 2019-01-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-security-assessmentmetadata-2019-01-01-preview-swagger. Use when a task mentions Security Center or operations such as AssessmentsMetadataList, AssessmentsMetadataGet, AssessmentsMetadataSubscriptionList.
---

# Security Center

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Center API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-security-assessmentmetadata-2019-01-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-security-assessmentmetadata-2019-01-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `AssessmentsMetadataList` — `GET /providers/Microsoft.Security/assessmentMetadata`: Get metadata information on all assessment types
- `AssessmentsMetadataGet` — `GET /providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`: Get metadata information on an assessment type
- `AssessmentsMetadataSubscriptionList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata`: Get metadata information on all assessment types in a specific subscription
- `AssessmentsMetadataSubscriptionGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`: Get metadata information on an assessment type in a specific subscription
- `AssessmentsMetadataSubscriptionCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`: Create metadata information on an assessment type in a specific subscription
- `AssessmentsMetadataSubscriptionDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Security/assessmentMetadata/{assessmentMetadataName}`: Delete metadata information on an assessment type in a specific subscription, will cause the…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-security-assessmentmetadata-2019-01-01-preview-swagger/`.
