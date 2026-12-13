---
name: apisguru-apis-googleapis-com-retail-v2alpha-openapi
description: Call the Vertex AI Search for Retail API API (version v2alpha, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-retail-v2alpha-openapi. Use when a task mentions Vertex AI Search for Retail API or operations such as retail.projects.locations.catalogs.attributesConfig.addCatalogAttribute, retail.projects.locations.catalogs.attributesConfig.batchRemoveCatalogAttributes, retail.projects.locations.catalogs.attributesConfig.removeCatalogAttribute.
---

# Vertex AI Search for Retail API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vertex AI Search for Retail API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-retail-v2alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-retail-v2alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://retail.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 46 shown)

- `retail.projects.locations.catalogs.attributesConfig.addCatalogAttribute` — `POST /v2alpha/{attributesConfig}:addCatalogAttribute`: Adds the specified CatalogAttribute to the AttributesConfig.
- `retail.projects.locations.catalogs.attributesConfig.batchRemoveCatalogAttributes` — `POST /v2alpha/{attributesConfig}:batchRemoveCatalogAttributes`: Removes all specified CatalogAttributes from the AttributesConfig.
- `retail.projects.locations.catalogs.attributesConfig.removeCatalogAttribute` — `POST /v2alpha/{attributesConfig}:removeCatalogAttribute`: Removes the specified CatalogAttribute from the AttributesConfig.
- `retail.projects.locations.catalogs.attributesConfig.replaceCatalogAttribute` — `POST /v2alpha/{attributesConfig}:replaceCatalogAttribute`: Replaces the specified CatalogAttribute in the AttributesConfig by updating the catalog attribute…
- `retail.projects.locations.catalogs.completeQuery` — `GET /v2alpha/{catalog}:completeQuery`: Completes the specified prefix with keyword suggestions.
- `retail.projects.locations.catalogs.exportAnalyticsMetrics` — `POST /v2alpha/{catalog}:exportAnalyticsMetrics`: Exports analytics metrics.
- `retail.projects.locations.catalogs.getDefaultBranch` — `GET /v2alpha/{catalog}:getDefaultBranch`: Get which branch is currently default branch set by CatalogService.SetDefaultBranch method under a…
- `retail.projects.locations.catalogs.setDefaultBranch` — `POST /v2alpha/{catalog}:setDefaultBranch`: Set a specified branch id as default branch.
- `retail.projects.operations.get` — `GET /v2alpha/{name}`: Gets the latest state of a long-running operation.
- `retail.projects.locations.catalogs.servingConfigs.delete` — `DELETE /v2alpha/{name}`: Deletes a ServingConfig.
- `retail.projects.locations.catalogs.servingConfigs.patch` — `PATCH /v2alpha/{name}`: Updates a ServingConfig.
- `retail.projects.operations.list` — `GET /v2alpha/{name}/operations`: Lists operations that match the specified filter in the request.
- `retail.projects.locations.catalogs.models.pause` — `POST /v2alpha/{name}:pause`: Pauses the training of an existing model.
- `retail.projects.locations.catalogs.models.resume` — `POST /v2alpha/{name}:resume`: Resumes the training of an existing model.
- `retail.projects.locations.catalogs.branches.products.setInventory` — `POST /v2alpha/{name}:setInventory`: Updates inventory information for a Product while respecting the last update timestamps of each…
- `retail.projects.locations.catalogs.models.tune` — `POST /v2alpha/{name}:tune`: Tunes an existing model.
- `retail.projects.locations.catalogs.list` — `GET /v2alpha/{parent}/catalogs`: Lists all the Catalogs associated with the project.
- `retail.projects.locations.catalogs.completionData.import` — `POST /v2alpha/{parent}/completionData:import`: Bulk import of processed completion dataset.
- `retail.projects.locations.catalogs.controls.list` — `GET /v2alpha/{parent}/controls`: Lists all Controls by their parent Catalog.
- `retail.projects.locations.catalogs.controls.create` — `POST /v2alpha/{parent}/controls`: Creates a Control.
- `retail.projects.locations.catalogs.merchantCenterAccountLinks.list` — `GET /v2alpha/{parent}/merchantCenterAccountLinks`: Lists all MerchantCenterAccountLinks under the specified parent Catalog.
- `retail.projects.locations.catalogs.merchantCenterAccountLinks.create` — `POST /v2alpha/{parent}/merchantCenterAccountLinks`: Creates a MerchantCenterAccountLink.
- `retail.projects.locations.catalogs.models.list` — `GET /v2alpha/{parent}/models`: Lists all the models linked to this event store.
- `retail.projects.locations.catalogs.models.create` — `POST /v2alpha/{parent}/models`: Creates a new model.
- `retail.projects.locations.catalogs.branches.products.list` — `GET /v2alpha/{parent}/products`: Gets a list of Products.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-retail-v2alpha-openapi/`.
