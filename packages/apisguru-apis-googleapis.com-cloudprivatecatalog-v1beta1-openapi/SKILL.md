---
name: apisguru-apis-googleapis-com-cloudprivatecatalog-v1beta1-openapi
description: Call the Cloud Private Catalog API (version v1beta1, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi. Use when a task mentions Cloud Private Catalog or operations such as cloudprivatecatalog.organizations.catalogs.search, cloudprivatecatalog.organizations.products.search, cloudprivatecatalog.organizations.versions.search.
---

# Cloud Private Catalog

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Private Catalog API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudprivatecatalog.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (3)

- `cloudprivatecatalog.organizations.catalogs.search` — `GET /v1beta1/{resource}/catalogs:search`: Search Catalog resources that consumers have access to, within the scope of the consumer cloud…
- `cloudprivatecatalog.organizations.products.search` — `GET /v1beta1/{resource}/products:search`: Search Product resources that consumers have access to, within the scope of the consumer cloud…
- `cloudprivatecatalog.organizations.versions.search` — `GET /v1beta1/{resource}/versions:search`: Search Version resources that consumers have access to, within the scope of the consumer cloud…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi/`.
