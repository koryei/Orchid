---
name: apisguru-apis-azure-com-imds-2019-08-01-swagger
description: Call the InstanceMetadataClient API (version 2019-08-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-imds-2019-08-01-swagger. Use when a task mentions InstanceMetadataClient or operations such as AttestedGetDocument, IdentityGetInfo, IdentityGetToken.
---

# InstanceMetadataClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the InstanceMetadataClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-imds-2019-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-imds-2019-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://169.254.169.254/metadata`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `AttestedGetDocument` — `GET /attested/document`: Get Attested Data for the Virtual Machine.
- `IdentityGetInfo` — `GET /identity/info`: Get information about AAD Metadata
- `IdentityGetToken` — `GET /identity/oauth2/token`: Get a Token from Azure AD
- `InstancesGetMetadata` — `GET /instance`: Get Instance Metadata for the Virtual Machine.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-imds-2019-08-01-swagger/`.
