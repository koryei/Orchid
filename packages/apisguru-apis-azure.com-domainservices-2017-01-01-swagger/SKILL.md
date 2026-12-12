---
name: apisguru-apis-azure-com-domainservices-2017-01-01-swagger
description: Call the Domain Services Resource Provider API (version 2017-01-01, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-domainservices-2017-01-01-swagger. Use when a task mentions Domain Services Resource Provider or operations such as DomainServiceOperationsList, DomainServicesList, DomainServicesListByResourceGroup.
---

# Domain Services Resource Provider

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Domain Services Resource Provider API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-domainservices-2017-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-domainservices-2017-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (7)

- `DomainServiceOperationsList` — `GET /providers/Microsoft.AAD/operations`: Lists all the available Domain Services operations.
- `DomainServicesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices`: List Domain Services in Subscription (GET Resources)
- `DomainServicesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices`: List Domain Services in Resource Group (GET Resources)
- `DomainServicesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`: Get Domain Service (GET Resources)
- `DomainServicesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`: Create or Update Domain Service (PUT Resource)
- `DomainServicesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`: Delete Domain Service (DELETE Resource)
- `DomainServicesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`: Update Domain Service (PATCH Resource)

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-domainservices-2017-01-01-swagger/`.
