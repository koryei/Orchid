---
name: apisguru-apis-azure-com-azsadmin-galleryitem-2015-04-01-swagger
description: Call the GalleryManagementClient API (version 2015-04-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azsadmin-galleryitem-2015-04-01-swagger. Use when a task mentions GalleryManagementClient or operations such as GalleryItemsList, GalleryItemsCreate, GalleryItemsGet.
---

# GalleryManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GalleryManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azsadmin-galleryitem-2015-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azsadmin-galleryitem-2015-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adminmanagement.local.azurestack.external`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `GalleryItemsList` — `GET /subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems`: Lists gallery items.
- `GalleryItemsCreate` — `POST /subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems`: Uploads a provider gallery item to the storage.
- `GalleryItemsGet` — `GET /subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems/{galleryItemName}`: Get a specific gallery item.
- `GalleryItemsDelete` — `DELETE /subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems/{galleryItemName}`: Delete a specific gallery item.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azsadmin-galleryitem-2015-04-01-swagger/`.
