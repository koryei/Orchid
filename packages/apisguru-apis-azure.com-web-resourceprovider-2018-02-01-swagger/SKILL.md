---
name: apisguru-apis-azure-com-web-resourceprovider-2018-02-01-swagger
description: Call the API Client API (version 2018-02-01, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-resourceprovider-2018-02-01-swagger. Use when a task mentions API Client or operations such as GetPublishingUser, UpdatePublishingUser, ListSourceControls.
---

# API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-resourceprovider-2018-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-resourceprovider-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (17)

- `GetPublishingUser` — `GET /providers/Microsoft.Web/publishingUsers/web`: Gets publishing user
- `UpdatePublishingUser` — `PUT /providers/Microsoft.Web/publishingUsers/web`: Updates publishing user
- `ListSourceControls` — `GET /providers/Microsoft.Web/sourcecontrols`: Gets the source controls available for Azure websites.
- `GetSourceControl` — `GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}`: Gets source control token
- `UpdateSourceControl` — `PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}`: Updates source control token
- `ListBillingMeters` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters`: Gets a list of meters for a given location.
- `CheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability`: Check if a resource name is available.
- `GetSubscriptionDeploymentLocations` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations`: Gets list of available geo regions plus ministamps
- `ListGeoRegions` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions`: Get a list of available geographical regions.
- `ListSiteIdentifiersAssignedToHostName` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName`: List all apps that are assigned to a hostname.
- `ListPremierAddOnOffers` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers`: List all premier add-on offers.
- `ListSkus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/skus`: List all SKUs.
- `VerifyHostingEnvironmentVnet` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet`: Verifies if this VNET is compatible with an App Service Environment by analyzing the Network…
- `Move` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources`: Move resources between resource groups.
- `Validate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate`: Validate if a resource can be created.
- `ValidateContainerSettings` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validateContainerSettings`: Validate if the container settings are correct.
- `ValidateMove` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources`: Validate whether a resource can be moved.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-resourceprovider-2018-02-01-swagger/`.
