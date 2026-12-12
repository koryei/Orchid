---
name: apisguru-apis-agco-ats-com-v1-openapi
description: Call the AGCO API API (version v1, 277 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-agco-ats.com-v1-openapi. Use when a task mentions AGCO API or operations such as AftermarketServicesGetCerts, AftermarketServicesPutECU, AftermarketServicesGetEngineIQACodes.
---

# AGCO API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AGCO API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-agco-ats.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-agco-ats.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://secure.agco-ats.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 277 shown)

- `AftermarketServicesGetCerts` — `GET /api/v2/AftermarketServices/Certificates`: No Documentation Found.
- `AftermarketServicesPutECU` — `PUT /api/v2/AftermarketServices/ECUs/{serialNumber}`: Activate or Deactivate an ECU, or Report an ECU as Damaged.
- `AftermarketServicesGetEngineIQACodes` — `GET /api/v2/AftermarketServices/Engines/{serialNumber}/IQACodes`: Get injector codes given engine.
- `AftermarketServicesPutIQACodes` — `PUT /api/v2/AftermarketServices/Engines/{serialNumber}/IQACodes`: Report the IQA codes used by an engine
- `AftermarketServicesGetProductionData` — `GET /api/v2/AftermarketServices/Engines/{serialNumber}/ProductionData`: Get production calibration data for given engine.
- `AftermarketServicesGetConnectionStatus` — `GET /api/v2/AftermarketServices/Hello`: Check whether there is connectivity to AGCO Power Web Services
- `AftermarketServicesGetUserStatus` — `GET /api/v2/AftermarketServices/UserStatuses`: Retrieve the status of an EDT Kit Registration with AGCO Power Web Services
- `AftermarketServicesUpdateUserStatus` — `PUT /api/v2/AftermarketServices/UserStatuses`: Update the status of an EDT Kit Registration with AGCO Power Web Services
- `AuthenticationPutManageTokens` — `PUT /api/v2/AuthenticatedUsers/{UserID}/Tokens`: Manage API tokens.
- `AuthenticationDefault` — `POST /api/v2/Authentication`: Authenticate a user.
- `AuthenticationIsAlive` — `GET /api/v2/Authentication/IsAlive`: Acknowledges the connection to the API
- `AuthenticationRequestPasswordReset` — `POST /api/v2/Authentication/RequestPasswordReset`: Request a password reset.
- `AuthenticationResetPasword` — `POST /api/v2/Authentication/ResetPasword`: Reset a password
- `AuthorizationCategoriesGet` — `GET /api/v2/AuthorizationCategories`: Get authorization categories.
- `AuthorizationCategoriesPost` — `POST /api/v2/AuthorizationCategories`: Add an authorization category.
- `AuthorizationCategoriesGetUsers` — `GET /api/v2/AuthorizationCategories/Users`: Returns a report of access that users have to Authorization Categories.
- `AuthorizationCategoriesPut` — `PUT /api/v2/AuthorizationCategories/{id}`: Update an authorization category.
- `AuthorizationCategoriesDelete` — `DELETE /api/v2/AuthorizationCategories/{id}`: Remove an authorization category.
- `AuthorizationCategoriesAddUser` — `POST /api/v2/AuthorizationCategories/{id}/Users/{userID}`: Add a category that a user can see.
- `AuthorizationCategoriesRemoveUser` — `DELETE /api/v2/AuthorizationCategories/{id}/Users/{userID}`: Deletes a category a user could see.
- `AuthorizationCodeDefinitionsGetAuthorizationCodeDefinition` — `GET /api/v2/AuthorizationCodeDefinitions`: Get authorization code definitions.
- `AuthorizationCodeDefinitionsPostAuthorizationCodeDefinition` — `POST /api/v2/AuthorizationCodeDefinitions`: Add an authorization code definition.
- `AuthorizationCodeDefinitionsAddCategoryToDefinition` — `POST /api/v2/AuthorizationCodeDefinitions/{ID}/Categories/{categoryID}`: Add a category to an authorizationCodeDefintion.
- `AuthorizationCodeDefinitionsRemoveCategoryFromDefinition` — `DELETE /api/v2/AuthorizationCodeDefinitions/{ID}/Categories/{categoryID}`: Deletes the category from the authorization code definition.
- `GET /api/v2/AuthorizationCodeDefinitions/{id}`: Get an authorization code definition by its ID

## Verify

Run `bun test` inside `packages/apisguru-apis-agco-ats.com-v1-openapi/`.
