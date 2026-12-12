---
name: apisguru-apis-apple-com-app-store-connect-1-4-1-openapi
description: Call the App Store Connect API API (version 1.4.1, 252 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apple.com-app-store-connect-1.4.1-openapi. Use when a task mentions App Store Connect API or operations such as ageRatingDeclarations-updateinstance, appCategories-getcollection, appCategories-getinstance.
---

# App Store Connect API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the App Store Connect API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apple.com-app-store-connect-1.4.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apple.com-app-store-connect-1.4.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.appstoreconnect.apple.com/`.
4. Authentication: HTTP Bearer (`itc-bearer-token`).

## Operations (25 of 252 shown)

- `ageRatingDeclarations-updateinstance` — `PATCH /v1/ageRatingDeclarations/{id}`
- `appCategories-getcollection` — `GET /v1/appCategories`
- `appCategories-getinstance` — `GET /v1/appCategories/{id}`
- `appCategories-parent-gettoonerelated` — `GET /v1/appCategories/{id}/parent`
- `appCategories-subcategories-gettomanyrelated` — `GET /v1/appCategories/{id}/subcategories`
- `appEncryptionDeclarations-getcollection` — `GET /v1/appEncryptionDeclarations`
- `appEncryptionDeclarations-getinstance` — `GET /v1/appEncryptionDeclarations/{id}`
- `appEncryptionDeclarations-app-gettoonerelated` — `GET /v1/appEncryptionDeclarations/{id}/app`
- `appEncryptionDeclarations-builds-createtomanyrelationship` — `POST /v1/appEncryptionDeclarations/{id}/relationships/builds`
- `appInfoLocalizations-createinstance` — `POST /v1/appInfoLocalizations`
- `appInfoLocalizations-getinstance` — `GET /v1/appInfoLocalizations/{id}`
- `appInfoLocalizations-deleteinstance` — `DELETE /v1/appInfoLocalizations/{id}`
- `appInfoLocalizations-updateinstance` — `PATCH /v1/appInfoLocalizations/{id}`
- `appInfos-getinstance` — `GET /v1/appInfos/{id}`
- `appInfos-updateinstance` — `PATCH /v1/appInfos/{id}`
- `appInfos-ageRatingDeclaration-gettoonerelated` — `GET /v1/appInfos/{id}/ageRatingDeclaration`
- `appInfos-appInfoLocalizations-gettomanyrelated` — `GET /v1/appInfos/{id}/appInfoLocalizations`
- `appInfos-primaryCategory-gettoonerelated` — `GET /v1/appInfos/{id}/primaryCategory`
- `appInfos-primarySubcategoryOne-gettoonerelated` — `GET /v1/appInfos/{id}/primarySubcategoryOne`
- `appInfos-primarySubcategoryTwo-gettoonerelated` — `GET /v1/appInfos/{id}/primarySubcategoryTwo`
- `appInfos-secondaryCategory-gettoonerelated` — `GET /v1/appInfos/{id}/secondaryCategory`
- `appInfos-secondarySubcategoryOne-gettoonerelated` — `GET /v1/appInfos/{id}/secondarySubcategoryOne`
- `appInfos-secondarySubcategoryTwo-gettoonerelated` — `GET /v1/appInfos/{id}/secondarySubcategoryTwo`
- `appPreOrders-createinstance` — `POST /v1/appPreOrders`
- `appPreOrders-getinstance` — `GET /v1/appPreOrders/{id}`

## Verify

Run `bun test` inside `packages/apisguru-apis-apple.com-app-store-connect-1.4.1-openapi/`.
