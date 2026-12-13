---
name: apisguru-apis-azure-com-azsadmin-platformimages-2015-12-01-478bc
description: Call the Compute Admin Client API (version 2015-12-01-preview, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-platformimages-2015-12-01-preview-swagger. Use when a task mentions Compute Admin Client or operations such as PlatformImagesList, PlatformImagesGet, PlatformImagesCreate.
---

# Compute Admin Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Compute Admin Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-platformimages-2015-12-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-platformimages-2015-12-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `PlatformImagesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage`: Returns all platform images.
- `PlatformImagesGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage/publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`: Returns the requested platform image.
- `PlatformImagesCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage/publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`: Creates a platform image.
- `PlatformImagesDelete` — `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage/publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`: Deletes a platform image matching publisher, offer, skus and version

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-platformimages-2015-12-01-preview-swagger/`.
