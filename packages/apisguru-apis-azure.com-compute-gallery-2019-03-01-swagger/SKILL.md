---
name: apisguru-apis-azure-com-compute-gallery-2019-03-01-swagger
description: Call the SharedImageGalleryServiceClient API (version 2019-03-01, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-compute-gallery-2019-03-01-swagger. Use when a task mentions SharedImageGalleryServiceClient or operations such as GalleriesList, GalleriesListByResourceGroup, GalleriesGet.
---

# SharedImageGalleryServiceClient

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task involves Azure Shared Image Galleries (a gallery that stores VM image definitions and versions) and you want a typed client or MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "List the galleries in my Azure subscription" or "list galleries in a resource group" → `Galleries_List` / `Galleries_ListByResourceGroup`.
- "Get, create, update or delete a Shared Image Gallery" → `Galleries_Get`, `Galleries_CreateOrUpdate`, `Galleries_Delete`.
- "List the applications in a gallery" or "get one gallery application" → `GalleryApplications_ListByGallery`, `GalleryApplications_Get`.
- "Publish a new gallery application version" → `GalleryApplications_CreateOrUpdate`, `GalleryApplicationVersions_CreateOrUpdate`.
- "Delete an application version" → `GalleryApplications_Delete`, `GalleryApplicationVersions_Delete`.
- "List the image definitions in a gallery" or "create a gallery image definition" → `GalleryImages_ListByGallery`, `GalleryImages_CreateOrUpdate`.
- "List or delete image versions" → `GalleryImageVersions_ListByGalleryImage`, `GalleryImageVersions_Delete`.
- "Check how far an image version has replicated" → `GalleryImageVersions_Get` with `expand: "ReplicationStatus"` (same for `GalleryApplicationVersions_Get`).

Do not use it for billing, virtual machines or storage accounts. It covers only the gallery, application, image and version resources listed below.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-compute-gallery-2019-03-01-swagger/src/client.ts`. Create one with `new OrchidClient({ accessToken })` or `createClient({ accessToken })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-compute-gallery-2019-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, named like `galleries_list`, `gallery_images_get` or `gallery_image_versions_create_or_update`.
3. Base URL: `https://management.azure.com` (override with `baseUrl`).
4. Authentication: OAuth 2.0 against Azure Active Directory (OpenAPI scheme `azure_auth`, scope `user_impersonation`). Pass the token as `accessToken`; the client sends it as `Authorization: Bearer <token>`.
5. Every call needs `subscriptionId` and `resourceGroupName`; gallery, application, image and version calls add the matching name parameter. The API version travels as the `api-version` query parameter and defaults to `2019-03-01`.

## Operations (21)

- `Galleries_List` (`galleriesList`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/galleries`: List galleries under a subscription.
- `Galleries_ListByResourceGroup` (`galleriesListByResourceGroup`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries`: List galleries under a resource group.
- `Galleries_Get` (`galleriesGet`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Retrieves information about a Shared Image Gallery.
- `Galleries_CreateOrUpdate` (`galleriesCreateOrUpdate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Create or update a Shared Image Gallery.
- `Galleries_Delete` (`galleriesDelete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`: Delete a Shared Image Gallery.
- `GalleryApplications_ListByGallery` (`galleryApplicationsListByGallery`) — `GET .../galleries/{galleryName}/applications`: List gallery Application Definitions in a gallery.
- `GalleryApplications_Get` (`galleryApplicationsGet`) — `GET .../applications/{galleryApplicationName}`: Retrieves information about a gallery Application Definition.
- `GalleryApplications_CreateOrUpdate` (`galleryApplicationsCreateOrUpdate`) — `PUT .../applications/{galleryApplicationName}`: Create or update a gallery Application Definition.
- `GalleryApplications_Delete` (`galleryApplicationsDelete`) — `DELETE .../applications/{galleryApplicationName}`: Delete a gallery Application.
- `GalleryApplicationVersions_ListByGalleryApplication` (`galleryApplicationVersionsListByGalleryApplication`) — `GET .../applications/{galleryApplicationName}/versions`: List gallery Application Versions in a gallery Application Definition.
- `GalleryApplicationVersions_Get` (`galleryApplicationVersionsGet`) — `GET .../versions/{galleryApplicationVersionName}`: Retrieves information about a gallery Application Version. Accepts `expand: "ReplicationStatus"`.
- `GalleryApplicationVersions_CreateOrUpdate` (`galleryApplicationVersionsCreateOrUpdate`) — `PUT .../versions/{galleryApplicationVersionName}`: Create or update a gallery Application Version.
- `GalleryApplicationVersions_Delete` (`galleryApplicationVersionsDelete`) — `DELETE .../versions/{galleryApplicationVersionName}`: Delete a gallery Application Version.
- `GalleryImages_ListByGallery` (`galleryImagesListByGallery`) — `GET .../galleries/{galleryName}/images`: List gallery Image Definitions in a gallery.
- `GalleryImages_Get` (`galleryImagesGet`) — `GET .../images/{galleryImageName}`: Retrieves information about a gallery Image Definition.
- `GalleryImages_CreateOrUpdate` (`galleryImagesCreateOrUpdate`) — `PUT .../images/{galleryImageName}`: Create or update a gallery Image Definition.
- `GalleryImages_Delete` (`galleryImagesDelete`) — `DELETE .../images/{galleryImageName}`: Delete a gallery image.
- `GalleryImageVersions_ListByGalleryImage` (`galleryImageVersionsListByGalleryImage`) — `GET .../images/{galleryImageName}/versions`: List gallery Image Versions in a gallery Image Definition.
- `GalleryImageVersions_Get` (`galleryImageVersionsGet`) — `GET .../versions/{galleryImageVersionName}`: Retrieves information about a gallery Image Version. Accepts `expand: "ReplicationStatus"`.
- `GalleryImageVersions_CreateOrUpdate` (`galleryImageVersionsCreateOrUpdate`) — `PUT .../versions/{galleryImageVersionName}`: Create or update a gallery Image Version.
- `GalleryImageVersions_Delete` (`galleryImageVersionsDelete`) — `DELETE .../versions/{galleryImageVersionName}`: Delete a gallery Image Version.

Paths starting with `...` share the prefix `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/galleries/{galleryName}`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-compute-gallery-2019-03-01-swagger/`.
