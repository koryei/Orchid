---
name: apisguru-apis-azure-com-servermanagement-2016-07-01-previe-96227
description: Call the ServerManagement API (version 2016-07-01-preview, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servermanagement-2016-07-01-preview-swagger. Use when a task mentions ServerManagement or operations such as GatewayList, NodeList, GatewayListForResourceGroup.
---

# ServerManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServerManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete requests that should bring you here:

- "List every gateway in my Azure subscription" (`GatewayList`).
- "Which nodes are in this resource group?" (`NodeListForResourceGroup`).
- "Show me the gateway named gw1, with its status" (`GatewayGet`).
- "Create a gateway with upgradeMode set to Manual" (`GatewayCreate`).
- "Get the gateway profile" or "regenerate the gateway profile" (`GatewayGetProfile`, `GatewayRegenerateProfile`).
- "Upgrade the gateway to the latest version" (`GatewayUpgrade`).
- "Delete the node" or "delete this session" (`NodeDelete`, `SessionDelete`).
- "Open a session on the node" (`SessionCreate`).
- "List the active PowerShell sessions" (`PowerShellListSession`).
- "Run this script in the PowerShell session" (`PowerShellInvokeCommand`).
- "What is the status of that command?" or "cancel it" (`PowerShellGetCommandStatus`, `PowerShellCancelCommand`).
- "Complete this partial command" (`PowerShellTabCompletion`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servermanagement-2016-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servermanagement-2016-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Pass an Azure access token as `token` in the client options.

## Operations (25)

- `GatewayList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways`: Returns gateways in a subscription.
- `NodeList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes`: Lists nodes in a subscription.
- `GatewayListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways`: Returns gateways in a resource group.
- `GatewayGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Gets a gateway.
- `GatewayCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Creates or updates a ManagementService gateway.
- `GatewayDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Deletes a gateway from a resource group.
- `GatewayUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Updates a gateway belonging to a resource group.
- `GatewayGetProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/profile`: Gets a gateway profile.
- `GatewayRegenerateProfile` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/regenerateprofile`: Regenerate a gateway's profile
- `GatewayUpgrade` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/upgradetolatest`: Upgrades a gateway.
- `NodeListForResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes`: Lists nodes in a resource group.
- `NodeGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Gets a management node.
- `NodeCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Creates or updates a management node.
- `NodeDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: deletes a management node
- `NodeUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Updates a management node.
- `SessionGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}`: Gets a session for a node.
- `SessionCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}`: Creates a session for a node.
- `SessionDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}`: Deletes a session for a node.
- `PowerShellListSession` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions`: Gets a list of the active sessions.
- `PowerShellGetCommandStatus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}`: Gets the status of a command.
- `PowerShellCreateSession` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}`: Creates a PowerShell session.
- `PowerShellUpdateCommand` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}`: Updates a running PowerShell command with more data.
- `PowerShellCancelCommand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/cancel`: Cancels a PowerShell command.
- `PowerShellInvokeCommand` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/invokeCommand`: Creates a PowerShell script and invokes it.
- `PowerShellTabCompletion` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/tab`: Gets tab completion values for a command.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servermanagement-2016-07-01-preview-swagger/`.
