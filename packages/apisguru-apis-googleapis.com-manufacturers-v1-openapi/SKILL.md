---
name: apisguru-apis-googleapis-com-manufacturers-v1-openapi
description: Call the Manufacturer Center API API (version v1, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-manufacturers-v1-openapi. Use when a task mentions Manufacturer Center API or operations such as manufacturers.accounts.languages.productCertifications.get, manufacturers.accounts.languages.productCertifications.delete, manufacturers.accounts.languages.productCertifications.patch.
---

# Manufacturer Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Manufacturer Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-manufacturers-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-manufacturers-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://manufacturers.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (8)

- `manufacturers.accounts.languages.productCertifications.get` — `GET /v1/{name}`: Gets a product certification by its name.
- `manufacturers.accounts.languages.productCertifications.delete` — `DELETE /v1/{name}`: Deletes a product certification by its name.
- `manufacturers.accounts.languages.productCertifications.patch` — `PATCH /v1/{name}`: Updates (or creates if allowmissing = true) a product certification which links certifications…
- `manufacturers.accounts.languages.productCertifications.list` — `GET /v1/{parent}/productCertifications`: Lists product certifications from a specified certification body.
- `manufacturers.accounts.products.list` — `GET /v1/{parent}/products`: Lists all the products in a Manufacturer Center account.
- `manufacturers.accounts.products.get` — `GET /v1/{parent}/products/{name}`: Gets the product from a Manufacturer Center account, including product issues.
- `manufacturers.accounts.products.update` — `PUT /v1/{parent}/products/{name}`: Inserts or updates the attributes of the product in a Manufacturer Center account.
- `manufacturers.accounts.products.delete` — `DELETE /v1/{parent}/products/{name}`: Deletes the product from a Manufacturer Center account.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-manufacturers-v1-openapi/`.
