---
name: apisguru-apis-azure-com-azsadmin-vmextensions-2015-12-01-p-870a0
description: Call the Compute Admin Client API (version 2015-12-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-vmextensions-2015-12-01-preview-swagger. Use when a task mentions Compute Admin Client or operations such as VMExtensionsList, VMExtensionsGet, VMExtensionsCreate.
---

# Compute Admin Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Compute Admin Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-vmextensions-2015-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-vmextensions-2015-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `VMExtensionsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension`: Returns a list of all Virtual Machine Extension Images.
- `VMExtensionsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}`: Returns requested Virtual Machine Extension Image.
- `VMExtensionsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}`: Create a Virtual Machine Extension Image.
- `VMExtensionsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}`: Deletes a Virtual Machine Extension Image.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-vmextensions-2015-12-01-preview-swagger/`.
