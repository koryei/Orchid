---
name: apisguru-apis-googleapis-com-vision-v1-openapi
description: Call the Cloud Vision API API (version v1, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-vision-v1-openapi. Use when a task mentions Cloud Vision API or operations such as vision.files.annotate, vision.files.asyncBatchAnnotate, vision.images.annotate.
---

# Cloud Vision API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Vision API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-vision-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-vision-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vision.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (23)

- `vision.files.annotate` — `POST /v1/files:annotate`: Service that performs image detection and annotation for a batch of files.
- `vision.files.asyncBatchAnnotate` — `POST /v1/files:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of generic files, such as PDF files…
- `vision.images.annotate` — `POST /v1/images:annotate`: Run image detection and annotation for a batch of images.
- `vision.images.asyncBatchAnnotate` — `POST /v1/images:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of images.
- `vision.projects.operations.get` — `GET /v1/{name}`: Gets the latest state of a long-running operation.
- `vision.projects.locations.productSets.delete` — `DELETE /v1/{name}`: Permanently deletes a ProductSet.
- `vision.projects.locations.productSets.patch` — `PATCH /v1/{name}`: Makes changes to a ProductSet resource.
- `vision.projects.locations.productSets.products.list` — `GET /v1/{name}/products`: Lists the Products in a ProductSet, in an unspecified order.
- `vision.projects.locations.productSets.addProduct` — `POST /v1/{name}:addProduct`: Adds a Product to the specified ProductSet.
- `vision.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `vision.projects.locations.productSets.removeProduct` — `POST /v1/{name}:removeProduct`: Removes a Product from the specified ProductSet.
- `vision.projects.locations.files.annotate` — `POST /v1/{parent}/files:annotate`: Service that performs image detection and annotation for a batch of files.
- `vision.projects.locations.files.asyncBatchAnnotate` — `POST /v1/{parent}/files:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of generic files, such as PDF files…
- `vision.projects.locations.images.annotate` — `POST /v1/{parent}/images:annotate`: Run image detection and annotation for a batch of images.
- `vision.projects.locations.images.asyncBatchAnnotate` — `POST /v1/{parent}/images:asyncBatchAnnotate`: Run asynchronous image detection and annotation for a list of images.
- `vision.projects.locations.productSets.list` — `GET /v1/{parent}/productSets`: Lists ProductSets in an unspecified order.
- `vision.projects.locations.productSets.create` — `POST /v1/{parent}/productSets`: Creates and returns a new ProductSet resource.
- `vision.projects.locations.productSets.import` — `POST /v1/{parent}/productSets:import`: Asynchronous API that imports a list of reference images to specified product sets based on a list…
- `vision.projects.locations.products.list` — `GET /v1/{parent}/products`: Lists products in an unspecified order.
- `vision.projects.locations.products.create` — `POST /v1/{parent}/products`: Creates and returns a new product resource.
- `vision.projects.locations.products.purge` — `POST /v1/{parent}/products:purge`: Asynchronous API to delete all Products in a ProductSet or all Products that are in no ProductSet.
- `vision.projects.locations.products.referenceImages.list` — `GET /v1/{parent}/referenceImages`: Lists reference images.
- `vision.projects.locations.products.referenceImages.create` — `POST /v1/{parent}/referenceImages`: Creates and returns a new ReferenceImage resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-vision-v1-openapi/`.
