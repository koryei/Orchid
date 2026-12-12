---
name: apisguru-apis-azure-com-enterpriseknowledgegraph-enterpris-02132
description: Call the Azure Enterprise Knowledge Graph Service API (version 2018-12-03, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-enterpriseknowledgegraph-enterpriseknowledgegraphswagger-2018-12-0. Use when a task mentions Azure Enterprise Knowledge Graph Service or operations such as OperationsList, EnterpriseKnowledgeGraphList, EnterpriseKnowledgeGraphListByResourceGroup.
---

# Azure Enterprise Knowledge Graph Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Enterprise Knowledge Graph Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-enterpriseknowledgegraph-enterpriseknowledgegraphswagger-2018-12-0/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-enterpriseknowledgegraph-enterpriseknowledgegraphswagger-2018-12-0/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `OperationsList` — `GET /providers/Microsoft.EnterpriseKnowledgeGraph/operations`: Lists all the available EnterpriseKnowledgeGraph services operations.
- `EnterpriseKnowledgeGraphList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.EnterpriseKnowledgeGraph/services`: Returns all the resources of a particular type belonging to a subscription.
- `EnterpriseKnowledgeGraphListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services`: Returns all the resources of a particular type belonging to a resource group
- `EnterpriseKnowledgeGraphGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`: Returns a EnterpriseKnowledgeGraph service specified by the parameters.
- `EnterpriseKnowledgeGraphCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`: Creates a EnterpriseKnowledgeGraph Service.
- `EnterpriseKnowledgeGraphDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`: Deletes a EnterpriseKnowledgeGraph Service from the resource group.
- `EnterpriseKnowledgeGraphUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EnterpriseKnowledgeGraph/services/{resourceName}`: Updates a EnterpriseKnowledgeGraph Service

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-enterpriseknowledgegraph-enterpriseknowledgegraphswagger-2018-12-0/`.
