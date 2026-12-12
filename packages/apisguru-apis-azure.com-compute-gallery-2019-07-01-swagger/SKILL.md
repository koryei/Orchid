---
name: apisguru-apis-azure-com-compute-gallery-2019-07-01-swagger
description: Call the SharedImageGalleryServiceClient API (version 2019-07-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger. Use when a task mentions SharedImageGalleryServiceClient or operations such as GalleriesList, GalleriesListByResourceGroup, GalleriesGet.
---

# SharedImageGalleryServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SharedImageGalleryServiceClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `GalleriesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries`: List galleries under a subscription.
- `GalleriesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries`: List galleries under a resource group.
- `GalleriesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Retrieves information about a Shared Image Gallery.
- `GalleriesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Create or update a Shared Image Gallery.
- `GalleriesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Delete a Shared Image Gallery.
- `GalleriesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Update a Shared Image Gallery.
- `GalleryApplicationsListByGallery` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications`: List gallery Application Definitions in a gallery.
- `GalleryApplicationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}`: Retrieves information about a gallery Application Definition.
- `GalleryApplicationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}`: Create or update a gallery Application Definition.
- `GalleryApplicationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}`: Delete a gallery Application.
- `GalleryApplicationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}`: Update a gallery Application Definition.
- `GalleryApplicationVersionsListByGalleryApplication` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}/versions`: List gallery Application Versions in a gallery Application Definition.
- `GalleryApplicationVersionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}`: Retrieves information about a gallery Application Version.
- `GalleryApplicationVersionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}`: Create or update a gallery Application Version.
- `GalleryApplicationVersionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}`: Delete a gallery Application Version.
- `GalleryApplicationVersionsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/applications/{galleryApplicationName}/versions/{galleryApplicationVersionName}`: Update a gallery Application Version.
- `GalleryImagesListByGallery` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images`: List gallery Image Definitions in a gallery.
- `GalleryImagesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}`: Retrieves information about a gallery Image Definition.
- `GalleryImagesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}`: Create or update a gallery Image Definition.
- `GalleryImagesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}`: Delete a gallery image.
- `GalleryImagesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}`: Update a gallery Image Definition.
- `GalleryImageVersionsListByGalleryImage` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions`: List gallery Image Versions in a gallery Image Definition.
- `GalleryImageVersionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}`: Retrieves information about a gallery Image Version.
- `GalleryImageVersionsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}`: Create or update a gallery Image Version.
- `GalleryImageVersionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}/images/{galleryImageName}/versions/{galleryImageVersionName}`: Delete a gallery Image Version.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-gallery-2019-07-01-swagger/`.
