---
name: apisguru-apis-googleapis-com-cloudprivatecatalogproducer-v-fb6c2
description: Call the Cloud Private Catalog Producer API (version v1beta1, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudprivatecatalogproducer-v1beta1-openapi. Use when a task mentions Cloud Private Catalog Producer or operations such as cloudprivatecatalogproducer.catalogs.list, cloudprivatecatalogproducer.catalogs.create, cloudprivatecatalogproducer.operations.list.
---

# Cloud Private Catalog Producer

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Private Catalog Producer API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudprivatecatalogproducer-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudprivatecatalogproducer-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudprivatecatalogproducer.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (19)

- `cloudprivatecatalogproducer.catalogs.list` — `GET /v1beta1/catalogs`: Lists Catalog resources that the producer has access to, within the scope of the parent resource.
- `cloudprivatecatalogproducer.catalogs.create` — `POST /v1beta1/catalogs`: Creates a new Catalog resource.
- `cloudprivatecatalogproducer.operations.list` — `GET /v1beta1/operations`: Lists operations that match the specified filter in the request.
- `cloudprivatecatalogproducer.catalogs.products.versions.get` — `GET /v1beta1/{name}`: Returns the requested Version resource.
- `cloudprivatecatalogproducer.catalogs.products.versions.delete` — `DELETE /v1beta1/{name}`: Hard deletes a Version.
- `cloudprivatecatalogproducer.catalogs.products.versions.patch` — `PATCH /v1beta1/{name}`: Updates a specific Version resource.
- `cloudprivatecatalogproducer.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `cloudprivatecatalogproducer.catalogs.products.copy` — `POST /v1beta1/{name}:copy`: Copies a Product under another Catalog.
- `cloudprivatecatalogproducer.catalogs.undelete` — `POST /v1beta1/{name}:undelete`: Undeletes a deleted Catalog and all resources under it.
- `cloudprivatecatalogproducer.catalogs.associations.list` — `GET /v1beta1/{parent}/associations`: Lists all Association resources under a catalog.
- `cloudprivatecatalogproducer.catalogs.associations.create` — `POST /v1beta1/{parent}/associations`: Creates an Association instance under a given Catalog.
- `cloudprivatecatalogproducer.catalogs.products.list` — `GET /v1beta1/{parent}/products`: Lists Product resources that the producer has access to, within the scope of the parent catalog.
- `cloudprivatecatalogproducer.catalogs.products.create` — `POST /v1beta1/{parent}/products`: Creates a Product instance under a given Catalog.
- `cloudprivatecatalogproducer.catalogs.products.versions.list` — `GET /v1beta1/{parent}/versions`: Lists Version resources that the producer has access to, within the scope of the parent Product.
- `cloudprivatecatalogproducer.catalogs.products.versions.create` — `POST /v1beta1/{parent}/versions`: Creates a Version instance under a given Product.
- `cloudprivatecatalogproducer.catalogs.products.icons.upload` — `POST /v1beta1/{product}/icons:upload`: Creates an Icon instance under a given Product.
- `cloudprivatecatalogproducer.catalogs.getIamPolicy` — `GET /v1beta1/{resource}:getIamPolicy`: Gets IAM policy for the specified Catalog.
- `cloudprivatecatalogproducer.catalogs.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the IAM policy for the specified Catalog.
- `cloudprivatecatalogproducer.catalogs.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Tests the IAM permissions for the specified Catalog.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudprivatecatalogproducer-v1beta1-openapi/`.
