---
name: apisguru-apis-azure-com-cognitiveservices-luis-authoring-3-e299b
description: Call the LUIS Authoring Client API (version 3.0-preview, 172 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger. Use when a task mentions LUIS Authoring Client or operations such as AppsList, AppsAdd, AppsListCortanaEndpoints.
---

# LUIS Authoring Client

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the LUIS Authoring Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Typical requests that should trigger this package:

- "List my LUIS apps" or "show the apps in this account" (`Apps_List`).
- "Create a new LUIS app", "delete this app", or "rename the app" (`Apps_Add`, `Apps_Delete`, `Apps_Update`).
- "Import an app from JSON" or "export version 0.1 as JSON" (`Apps_Import`, `Versions_Export`).
- "Which cultures does LUIS support?" or "list the prebuilt domains" (`Apps_ListSupportedCultures`, `Apps_ListAvailableCustomPrebuiltDomains`).
- "Add an intent", "add an entity", "add a closed list" (`Model_AddIntent`, `Model_AddEntity`, `Model_AddClosedList`).
- "Train this version and tell me the training status" (`Train_TrainVersion`, `Train_GetStatus`).
- "Publish the app" and "what is the endpoint URL?" (`Apps_Publish`, `Apps_ListEndpoints`).
- "Who can access this app?" or "give this email access" (`Permissions_List`, `Permissions_Add`).
- "Package the trained app as a GZip for the LUIS container" (`Apps_PackageTrainedApplicationAsGzip`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger/src/client.ts`. Build it with `createClient({ apiKey })` or `new OrchidClient(options)`, and call an operation by its operation id with `client.call(operationId, { pathParams, query, body })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema of `{ path, query, body }`; tool names are snake_case, such as `apps_list`. `createMcpServer(client).callTool(name, input)` runs one.
3. Base URL: the SDK defaults to `https://westus.api.cognitive.microsoft.com/luis/authoring/v3.0-preview`; the OpenAPI document lists `https://azure.local`. Override it with `baseUrl`.
4. Authentication: API key (`apiKeyHeader`), sent as the `Ocp-Apim-Subscription-Key` header. Pass it as `apiKey`.
5. Errors: retries cover 429, 502, 503 and 504; other failures throw `ApiError` with `status` and `body`.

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
