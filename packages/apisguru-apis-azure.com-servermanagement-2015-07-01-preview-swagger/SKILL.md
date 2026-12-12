---
name: apisguru-apis-azure-com-servermanagement-2015-07-01-previe-13331
description: Call the ServerManagement API (version 2015-07-01-preview, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-servermanagement-2015-07-01-preview-swagger. Use when a task mentions ServerManagement, Azure gateways, management nodes, node sessions or PowerShell console sessions.
---

# ServerManagement

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ServerManagement API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## Trigger phrases

Reach for this package when the request sounds like one of these. Each one maps to a real operation in the list below.

**Gateways**

- "List every gateway in my Azure subscription" → `Gateway_List` (`client.gatewayList`)
- "Which gateways are in this resource group?" → `Gateway_ListForResourceGroup` (`client.gatewayListForResourceGroup`)
- "Show me gateway `gateway1`" or "show its status details" → `Gateway_Get` (`client.gatewayGet`, with `expand: "status"`)
- "Create a gateway" or "change a gateway's auto-upgrade setting" → `Gateway_Create` / `Gateway_Update` (`client.gatewayCreate`, `client.gatewayUpdate`)
- "Delete the gateway" → `Gateway_Delete` (`client.gatewayDelete`)
- "Get the gateway profile", "regenerate the gateway profile" or "upgrade the gateway to the latest version" → `Gateway_GetProfile`, `Gateway_RegenerateProfile`, `Gateway_Upgrade`

**Nodes and sessions**

- "List the nodes in my subscription" or "list the nodes in this resource group" → `Node_List` / `Node_ListForResourceGroup` (`client.nodeList`, `client.nodeListForResourceGroup`)
- "Show node `node1`" → `Node_Get` (`client.nodeGet`)
- "Register a management node" or "update the node's connection" → `Node_Create` / `Node_Update` (`client.nodeCreate`, `client.nodeUpdate`)
- "Remove the node" → `Node_Delete` (`client.nodeDelete`)
- "Create a session on the node", "get the session" or "delete the session" → `Session_Create`, `Session_Get`, `Session_Delete`

**PowerShell console**

- "Which PowerShell sessions are open on this node?" → `PowerShell_ListSession` (`client.powerShellListSession`)
- "Open a PowerShell session" → `PowerShell_CreateSession` (`client.powerShellCreateSession`)
- "Check the status of my command" or "show the output so far" → `PowerShell_GetCommandStatus` (with `expand: "output"`)
- "Run this script on the node" → `PowerShell_InvokeCommand` (`client.powerShellInvokeCommand`)
- "Pull more output from the running command" → `PowerShell_UpdateCommand`
- "Cancel the command" → `PowerShell_CancelCommand`
- "What are the tab-completion options for this command?" → `PowerShell_TabCompletion`

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-servermanagement-2015-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id), and the `OrchidClient` class has one camelCase method per operation.
2. MCP: the tools live in `packages/apisguru-apis-azure.com-servermanagement-2015-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` wraps them in a server with `listTools` and `callTool`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`). Create the client with `new OrchidClient({ accessToken })` (or `createClient({ accessToken })`) and the token is sent as a bearer `Authorization` header.
5. API version: `api-version=2015-07-01-preview` is sent on every call unless you pass another value.

## Operations (25)

- `Gateway_List` (`GatewayList`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/gateways`: Lists gateways in a subscription.
- `Node_List` (`NodeList`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.ServerManagement/nodes`: Lists nodes in a subscription.
- `Gateway_ListForResourceGroup` (`GatewayListForResourceGroup`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways`: Returns gateways in a resource group.
- `Gateway_Get` (`GatewayGet`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Gets a gateway, optionally with `$expand=status`.
- `Gateway_Create` (`GatewayCreate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Creates or updates a ManagementService gateway.
- `Gateway_Delete` (`GatewayDelete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Deletes a gateway from a resource group.
- `Gateway_Update` (`GatewayUpdate`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}`: Updates a gateway belonging to a resource group.
- `Gateway_GetProfile` (`GatewayGetProfile`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/profile`: Gets a gateway profile.
- `Gateway_RegenerateProfile` (`GatewayRegenerateProfile`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/regenerateprofile`: Regenerates a gateway's profile.
- `Gateway_Upgrade` (`GatewayUpgrade`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/gateways/{gatewayName}/upgradetolatest`: Upgrades a gateway.
- `Node_ListForResourceGroup` (`NodeListForResourceGroup`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes`: Lists nodes in a resource group.
- `Node_Get` (`NodeGet`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Gets a management node.
- `Node_Create` (`NodeCreate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Creates or updates a management node.
- `Node_Delete` (`NodeDelete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Deletes a management node.
- `Node_Update` (`NodeUpdate`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}`: Updates a management node.
- `Session_Get` (`SessionGet`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}`: Gets a session for a node.
- `Session_Create` (`SessionCreate`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}`: Creates a session for a node.
- `Session_Delete` (`SessionDelete`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}`: Deletes a session for a node.
- `PowerShell_ListSession` (`PowerShellListSession`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions`: Gets a list of the active sessions.
- `PowerShell_GetCommandStatus` (`PowerShellGetCommandStatus`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}`: Gets the status of a command, optionally with `$expand=output`.
- `PowerShell_CreateSession` (`PowerShellCreateSession`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}`: Creates a PowerShell session.
- `PowerShell_UpdateCommand` (`PowerShellUpdateCommand`) — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}`: Updates a running PowerShell command with more data.
- `PowerShell_CancelCommand` (`PowerShellCancelCommand`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/cancel`: Cancels a PowerShell command.
- `PowerShell_InvokeCommand` (`PowerShellInvokeCommand`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/invokeCommand`: Creates a PowerShell script and invokes it.
- `PowerShell_TabCompletion` (`PowerShellTabCompletion`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServerManagement/nodes/{nodeName}/sessions/{session}/features/powerShellConsole/pssessions/{pssession}/tab`: Gets tab completion values for a command.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-servermanagement-2015-07-01-preview-swagger/`.
