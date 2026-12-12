---
name: apisguru-apis-azure-com-eventgrid-eventgrid-2018-09-15-pre-bcb07
description: Call the EventGridManagementClient API (version 2018-09-15-preview, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-eventgrid-eventgrid-2018-09-15-preview-swagger. Use when a task mentions EventGridManagementClient or operations such as OperationsList, TopicTypesList, TopicTypesGet.
---

# EventGridManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EventGridManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-eventgrid-eventgrid-2018-09-15-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-eventgrid-eventgrid-2018-09-15-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 38 shown)

- `OperationsList` — `GET /providers/Microsoft.EventGrid/operations`: List available operations
- `TopicTypesList` — `GET /providers/Microsoft.EventGrid/topicTypes`: List topic types
- `TopicTypesGet` — `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}`: Get a topic type
- `TopicTypesListEventTypes` — `GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes`: List event types
- `DomainsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains`: List domains under an Azure subscription
- `EventSubscriptionsListGlobalBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions`: Get an aggregated list of all global event subscriptions under an Azure subscription
- `EventSubscriptionsListRegionalBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`: List all regional event subscriptions under an Azure subscription
- `EventSubscriptionsListRegionalBySubscriptionForTopicType` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`: List all regional event subscriptions under an Azure subscription for a topic type
- `EventSubscriptionsListGlobalBySubscriptionForTopicType` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`: List all global event subscriptions for a topic type
- `TopicsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics`: List topics under an Azure subscription
- `DomainsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains`: List domains under a resource group
- `DomainsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}`: Get a domain
- `DomainsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}`: Create a domain
- `DomainsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}`: Delete a domain
- `DomainsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}`: Update a domain
- `DomainsListSharedAccessKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys`: List keys for a domain
- `DomainsRegenerateKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey`: Regenerate key for a domain
- `DomainTopicsListByDomain` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics`: List domain topics.
- `DomainTopicsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}`: Get a domain topic
- `EventSubscriptionsListByDomainTopic` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions`: List all event subscriptions for a specific domain topic
- `EventSubscriptionsListGlobalByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions`: List all global event subscriptions under an Azure subscription and resource group
- `EventSubscriptionsListRegionalByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`: List all regional event subscriptions under an Azure subscription and resource group
- `EventSubscriptionsListRegionalByResourceGroupForTopicType` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`: List all regional event subscriptions under an Azure subscription and resource group for a topic…
- `EventSubscriptionsListGlobalByResourceGroupForTopicType` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`: List all global event subscriptions under a resource group for a topic type
- `TopicsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics`: List topics under a resource group

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-eventgrid-eventgrid-2018-09-15-preview-swagger/`.
