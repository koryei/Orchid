---
name: apisguru-apis-azure-com-cognitiveservices-luis-authoring-3-e299b
description: Call the LUIS Authoring Client API (version 3.0-preview, 172 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger. Use when a task mentions LUIS Authoring Client or operations such as AppsList, AppsAdd, AppsListCortanaEndpoints.
---

# LUIS Authoring Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LUIS Authoring Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: API key (`apiKeyHeader`).

## Operations (25 of 172 shown)

- `AppsList` — `GET /apps/`: Lists all of the user's applications.
- `AppsAdd` — `POST /apps/`: Creates a new LUIS app.
- `AppsListCortanaEndpoints` — `GET /apps/assistants`: Gets the endpoint URLs for the prebuilt Cortana applications.
- `AppsListSupportedCultures` — `GET /apps/cultures`: Gets a list of supported cultures.
- `AppsListAvailableCustomPrebuiltDomains` — `GET /apps/customprebuiltdomains`: Gets all the available custom prebuilt domains for all cultures.
- `AppsAddCustomPrebuiltDomain` — `POST /apps/customprebuiltdomains`: Adds a prebuilt domain along with its intent and entity models as a new application.
- `AppsListAvailableCustomPrebuiltDomainsForCulture` — `GET /apps/customprebuiltdomains/{culture}`: Gets all the available prebuilt domains for a specific culture.
- `AppsListDomains` — `GET /apps/domains`: Gets the available application domains.
- `AppsImport` — `POST /apps/import`: Imports an application to LUIS, the application's structure is included in the request body.
- `AppsListUsageScenarios` — `GET /apps/usagescenarios`: Gets the application available usage scenarios.
- `AppsGet` — `GET /apps/{appId}`: Gets the application info.
- `AppsUpdate` — `PUT /apps/{appId}`: Updates the name or description of the application.
- `AppsDelete` — `DELETE /apps/{appId}`: Deletes an application.
- `AzureAccountsGetAssigned` — `GET /apps/{appId}/azureaccounts`: apps - Get LUIS Azure accounts assigned to the application
- `AzureAccountsAssignToApp` — `POST /apps/{appId}/azureaccounts`: apps - Assign a LUIS Azure account to an application
- `AzureAccountsRemoveFromApp` — `DELETE /apps/{appId}/azureaccounts`: apps - Removes an assigned LUIS Azure account from an application
- `AppsListEndpoints` — `GET /apps/{appId}/endpoints`: Returns the available endpoint deployment regions and URLs.
- `PermissionsList` — `GET /apps/{appId}/permissions`: Gets the list of user emails that have permissions to access your application.
- `PermissionsUpdate` — `PUT /apps/{appId}/permissions`: Replaces the current user access list with the new list sent in the body.
- `PermissionsAdd` — `POST /apps/{appId}/permissions`: Adds a user to the allowed list of users to access this LUIS application.
- `PermissionsDelete` — `DELETE /apps/{appId}/permissions`: Removes a user from the allowed list of users to access this LUIS application.
- `AppsPublish` — `POST /apps/{appId}/publish`: Publishes a specific version of the application.
- `AppsGetPublishSettings` — `GET /apps/{appId}/publishsettings`: Get the application publish settings including 'UseAllTrainingData'.
- `AppsUpdatePublishSettings` — `PUT /apps/{appId}/publishsettings`: Updates the application publish settings including 'UseAllTrainingData'.
- `AppsDownloadQueryLogs` — `GET /apps/{appId}/querylogs`: Gets the logs of the past month's endpoint queries for the application.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger/`.
