---
name: apisguru-apis-azure-com-network-natgateway-2019-04-01-swagger
description: Call the NetworkManagementClient API (version 2019-04-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-natgateway-2019-04-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NatGatewaysListAll, NatGatewaysList, NatGatewaysGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-natgateway-2019-04-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-natgateway-2019-04-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `NatGatewaysListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways`: Gets all the Nat Gateways in a subscription.
- `NatGatewaysList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways`: Gets all nat gateways in a resource group.
- `NatGatewaysGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}`: Gets the specified nat gateway in a specified resource group.
- `NatGatewaysCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}`: Creates or updates a nat gateway.
- `NatGatewaysDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}`: Deletes the specified nat gateway.
- `NatGatewaysUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}`: Updates nat gateway tags.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-natgateway-2019-04-01-swagger/`.
