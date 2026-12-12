---
name: apisguru-apis-azure-com-blockchain-2018-06-01-preview-swagger
description: Call the BlockchainManagementClient API (version 2018-06-01-preview, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger. Use when a task mentions BlockchainManagementClient or operations such as OperationsList, BlockchainMembersListAll, BlockchainMemberOperationResultsGet.
---

# BlockchainManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BlockchainManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (21)

- `OperationsList` — `GET /providers/Microsoft.Blockchain/operations`: Lists the available operations of Microsoft.Blockchain resource provider.
- `BlockchainMembersListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/blockchainMembers`: Lists the blockchain members for a subscription.
- `BlockchainMemberOperationResultsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/blockchainMemberOperationResults/{operationId}`: Get Async operation result.
- `LocationsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/checkNameAvailability`: To check whether a resource name is available.
- `LocationsListConsortiums` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/listConsortiums`: Lists the available consortiums for a subscription.
- `SkusList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/skus`: Lists the Skus of the resource type.
- `BlockchainMembersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers`: Lists the blockchain members for a resource group.
- `BlockchainMembersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}`: Get details about a blockchain member.
- `BlockchainMembersCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}`: Create a blockchain member.
- `BlockchainMembersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}`: Delete a blockchain member.
- `BlockchainMembersUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}`: Update a blockchain member.
- `BlockchainMembersListConsortiumMembers` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/consortiumMembers`: Lists the consortium members for a blockchain member.
- `BlockchainMembersListApiKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/listApiKeys`: Lists the API keys for a blockchain member.
- `BlockchainMembersListRegenerateApiKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/regenerateApiKeys`: Regenerate the API keys for a blockchain member.
- `TransactionNodesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes`: Lists the transaction nodes for a blockchain member.
- `TransactionNodesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}`: Get the details of the transaction node.
- `TransactionNodesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}`: Create or update the transaction node.
- `TransactionNodesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}`: Delete the transaction node.
- `TransactionNodesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}`: Update the transaction node.
- `TransactionNodesListApiKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/listApiKeys`: List the API keys for the transaction node.
- `TransactionNodesListRegenerateApiKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/regenerateApiKeys`: Regenerate the API keys for the blockchain member.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger/`.
