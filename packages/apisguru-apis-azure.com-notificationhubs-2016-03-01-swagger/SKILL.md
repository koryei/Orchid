---
name: apisguru-apis-azure-com-notificationhubs-2016-03-01-swagger
description: Call the NotificationHubsManagementClient API (version 2016-03-01, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger. Use when a task mentions NotificationHubsManagementClient or operations such as NamespacesCheckAvailability, NamespacesListAll, NamespacesList.
---

# NotificationHubsManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NotificationHubsManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25)

- `NamespacesCheckAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability`: Checks the availability of the given service namespace across all Azure subscriptions.
- `NamespacesListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces`: Lists all the available namespaces within the subscription irrespective of the resourceGroups.
- `NamespacesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces`: Lists the available namespaces within a resourceGroup.
- `NamespacesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}`: Returns the description for the specified namespace.
- `NamespacesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}`: Creates/Updates a service namespace.
- `NamespacesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}`: Deletes an existing namespace.
- `NamespacesPatch` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}`: Patches the existing namespace
- `NamespacesListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules`: Gets the authorization rules for a namespace.
- `NamespacesGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Gets an authorization rule for a namespace by name.
- `NamespacesCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Creates an authorization rule for a namespace
- `NamespacesDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}`: Deletes a namespace authorization rule
- `NamespacesListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys`: Gets the Primary and Secondary ConnectionStrings to the namespace
- `NamespacesRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the Primary/Secondary Keys to the Namespace Authorization Rule
- `NotificationHubsCheckAvailability` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/checkNotificationHubAvailability`: Checks the availability of the given notificationHub in a namespace.
- `NotificationHubsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs`: Lists the notification hubs associated with a namespace.
- `NotificationHubsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}`: Lists the notification hubs associated with a namespace.
- `NotificationHubsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}`: Creates/Update a NotificationHub in a namespace.
- `NotificationHubsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}`: Deletes a notification hub associated with a namespace.
- `NotificationHubsListAuthorizationRules` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules`: Gets the authorization rules for a NotificationHub.
- `NotificationHubsGetAuthorizationRule` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}`: Gets an authorization rule for a NotificationHub by name.
- `NotificationHubsCreateOrUpdateAuthorizationRule` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}`: Creates/Updates an authorization rule for a NotificationHub
- `NotificationHubsDeleteAuthorizationRule` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}`: Deletes a notificationHub authorization rule
- `NotificationHubsListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/listKeys`: Gets the Primary and Secondary ConnectionStrings to the NotificationHub
- `NotificationHubsRegenerateKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys`: Regenerates the Primary/Secondary Keys to the NotificationHub Authorization Rule
- `NotificationHubsGetPnsCredentials` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/pnsCredentials`: Lists the PNS Credentials associated with a notification hub .

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-notificationhubs-2016-03-01-swagger/`.
