---
name: apisguru-apis-azure-com-customer-insights-2017-01-01-swagger
description: Call the CustomerInsightsManagementClient API (version 2017-01-01, 59 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-customer-insights-2017-01-01-swagger. Use when a task mentions CustomerInsightsManagementClient or operations such as Operations_List, Hubs_List, Hubs_ListByResourceGroup.
---

# CustomerInsightsManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure Customer Insights management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand. That covers managing Customer Insights hubs and the objects inside them: authorization policies, connectors, connector mappings, interactions, KPIs, links, profiles, relationship links, relationships, role assignments, roles, views and widget types.

## Trigger phrases

An AI assistant should reach for this package when a request sounds like one of these. Each phrase maps to a real operation.

- "List the Customer Insights operations this API supports" → `Operations_List`
- "Show every Customer Insights hub in my subscription" → `Hubs_List`
- "Which hubs are in this resource group?" → `Hubs_ListByResourceGroup`
- "Create a hub" or "update the settings of an existing hub" → `Hubs_CreateOrUpdate`
- "Change the tags or billing units on a hub" → `Hubs_Update`
- "Delete this hub" → `Hubs_Delete`
- "List the authorization policies on the hub" → `AuthorizationPolicies_ListByHub`
- "Rotate the primary key of this policy" → `AuthorizationPolicies_RegeneratePrimaryKey`
- "Rotate the secondary key of this policy" → `AuthorizationPolicies_RegenerateSecondaryKey`
- "What connectors does the hub have?" → `Connectors_ListByHub`
- "Add a connector to the hub" → `Connectors_CreateOrUpdate`
- "Show the mappings of this connector" → `ConnectorMappings_ListByConnector`
- "Give me an upload URL for a profile or interaction image" → `Images_GetUploadUrlForEntityType`
- "List the interactions in the hub" → `Interactions_ListByHub`
- "Which relationships should I link to this interaction?" → `Interactions_SuggestRelationshipLinks`
- "List the KPIs of the hub" → `Kpi_ListByHub`
- "Recalculate this KPI" → `Kpi_Reprocess`
- "Show the links in the hub" → `Links_ListByHub`
- "List the profiles in the hub" → `Profiles_ListByHub`
- "Which KPIs enrich this profile type?" → `Profiles_GetEnrichingKpis`
- "List the relationship links" → `RelationshipLinks_ListByHub`
- "List the relationships" → `Relationships_ListByHub`
- "Who is assigned which role on this hub?" → `RoleAssignments_ListByHub`
- "What roles exist in the hub?" → `Roles_ListByHub`
- "List the saved views for this user" → `Views_ListByHub`
- "Which widget types are available?" → `WidgetTypes_ListByHub`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-customer-insights-2017-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`, and `CustomerInsightsClient` has one typed method per operation (for example `listHubsByResourceGroup`, `getHub`, `listKpis`). The generic `client.op(operationId, params, options)` runs any operation by its OpenAPI id.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-customer-insights-2017-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` builds a server you can call with `server.callTool(name, args)`.
3. Path parameters: most operations are scoped to a hub, so they need `subscriptionId`, `resourceGroupName` and `hubName` together, plus the name of the object (for example `kpiName` or `profileName`).
4. Query parameters: `locale-code` on interaction and profile reads, and `userId` on view operations (use `*` for hub-level views).
5. Base URL: `https://management.azure.com`. The API version `2017-01-01` is sent as the `api-version` query parameter.
6. Authentication: OAuth 2.0 (`azure_auth`, scope `user_impersonation`). Pass an access token as `token`, or a `getToken` function and the client refreshes it, sharing one refresh across concurrent requests.

## Operations (25 of 59 shown)

- `Operations_List` — `GET /providers/Microsoft.CustomerInsights/operations`: Lists all of the available Customer Insights REST API operations.
- `Hubs_List` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs`: Gets all hubs in the specified subscription.
- `Hubs_ListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs`: Gets all the hubs in a resource group.
- `Hubs_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Gets information about the specified hub.
- `Hubs_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Creates a hub, or updates an existing hub.
- `Hubs_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Deletes the specified hub.
- `Hubs_Update` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}`: Updates a hub.
- `AuthorizationPolicies_ListByHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies`: Gets all the authorization policies in a specified hub.
- `AuthorizationPolicies_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}`: Gets an authorization policy in the hub.
- `AuthorizationPolicies_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}`: Creates an authorization policy or updates an existing authorization policy.
- `AuthorizationPolicies_RegeneratePrimaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`: Regenerates the primary policy key of the specified authorization policy.
- `AuthorizationPolicies_RegenerateSecondaryKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`: Regenerates the secondary policy key of the specified authorization policy.
- `Connectors_ListByHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors`: Gets all the connectors in the specified hub.
- `Connectors_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}`: Gets a connector in the hub.
- `Connectors_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}`: Creates a connector or updates an existing connector in the hub.
- `Connectors_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}`: Deletes a connector in the hub.
- `ConnectorMappings_ListByConnector` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings`: Gets all the connector mappings in the specified connector.
- `ConnectorMappings_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings/{mappingName}`: Gets a connector mapping in the connector.
- `ConnectorMappings_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings/{mappingName}`: Creates a connector mapping or updates an existing connector mapping in the connector.
- `ConnectorMappings_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/connectors/{connectorName}/mappings/{mappingName}`: Deletes a connector mapping in the connector.
- `Images_GetUploadUrlForData` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/images/getDataImageUploadUrl`: Gets data image upload URL.
- `Images_GetUploadUrlForEntityType` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/images/getEntityTypeImageUploadUrl`: Gets entity type (profile or interaction) image upload URL.
- `Interactions_ListByHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/interactions`: Gets all interactions in the hub.
- `Interactions_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/interactions/{interactionName}`: Gets information about the specified interaction.
- `Interactions_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs/{hubName}/interactions/{interactionName}`: Creates an interaction or updates an existing interaction within a hub.

The other 34 operations are in `SDK_ENDPOINTS` and in the package README.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-customer-insights-2017-01-01-swagger/`.
