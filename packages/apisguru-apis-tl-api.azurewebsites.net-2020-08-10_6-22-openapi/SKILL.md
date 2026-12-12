---
name: apisguru-apis-tl-api-azurewebsites-net-2020-08-10-6-22-openapi
description: Call the API API (version 2020-08-106-22, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tl-api.azurewebsites.net-2020-08-106-22-openapi. Use when a task mentions API or operations such as ArticlePut, ArticlePost, ArticleDelete.
---

# API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tl-api.azurewebsites.net-2020-08-10_6-22-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tl-api.azurewebsites.net-2020-08-10_6-22-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tl-api.azurewebsites.net`.
4. Authentication: API key (`apikey`), OAuth 2.0 (`bearer`).

## Operations (25 of 27 shown)

- `ArticlePut` — `PUT /api/Article`: update existing article
- `ArticlePost` — `POST /api/Article`: Add new article
- `ArticleDelete` — `DELETE /api/Article`: Delete article from the system
- `ArticleUpdateArticleGymDetails` — `PUT /api/Article/ArticleGymDetails`: Add article details that associate with a Gym
- `ArticleGetAddons` — `GET /api/Article/GetAddons`
- `ArticleGymArticleDetails` — `GET /api/Article/GymArticle/{articleId}/{gymId}`: Get Gym specific properties for article
- `ArticleAddMeasureUnit` — `POST /api/Article/MeasureUnit`: Add measure unit
- `ArticleGetMeasureUnits` — `GET /api/Article/MeasureUnits`: Get mesure units
- `ArticleGetRevenueAccounts` — `GET /api/Article/RevenueAccounts`: Get Revenue Accounts
- `ArticleSearch` — `GET /api/Article/Search`: Search articles It will only return basic information of article
- `ArticleUpdateStatus` — `PUT /api/Article/UpdateStatus`: Deactivate existing article
- `Articleget` — `GET /api/Article/{articleID}`: Get article details This will return all properties related to article entity
- `AuthLogin` — `POST /api/Auth/login`: Authenticate and provide token for autherizations.
- `Gymget` — `GET /api/Gym/{gymID}`: Get gym details This will return all properties related to gym entity
- `MembershipGet` — `GET /api/Membership`: Get all of the members details This will return all properties related to member entity
- `MembershipPost` — `POST /api/Membership`: Add new Member
- `PackageGet` — `GET /api/Package`: Get package details by packageId
- `PackagePut` — `PUT /api/Package`: Update existing package by its ID
- `PackagePost` — `POST /api/Package`: Insert new package into the system
- `PackageDelete` — `DELETE /api/Package`: Delete existing package
- `PackageSearch` — `GET /api/Package/Search`: Search packages
- `PackageUpdateStatus` — `PUT /api/Package/UpdateStatus`: Status update of existing package
- `StatusGet` — `GET /api/Status`: Get the current status of message
- `Testget` — `GET /api/Test`: Get the all Test objects.
- `UserGet` — `GET /api/User`: Get all Users detail This will return all properties related to User entity

## Verify

Run `bun test` inside `packages/apisguru-apis-tl-api.azurewebsites.net-2020-08-10_6-22-openapi/`.
