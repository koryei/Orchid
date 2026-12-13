---
name: apisguru-apis-azure-com-apimanagement-apimdiagnostics-2018-f3593
description: Call the ApiManagementClient API (version 2018-01-01, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-apimanagement-apimdiagnostics-2018-01-01-swagger. Use when a task mentions ApiManagementClient or operations such as DiagnosticListByService, DiagnosticGet, DiagnosticCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-apimanagement-apimdiagnostics-2018-01-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-apimanagement-apimdiagnostics-2018-01-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (10)

- `DiagnosticListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics`: Lists all diagnostics of the API Management service instance.
- `DiagnosticGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}`: Gets the details of the Diagnostic specified by its identifier.
- `DiagnosticCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}`: Creates a new Diagnostic or updates an existing one.
- `DiagnosticDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}`: Deletes the specified Diagnostic.
- `DiagnosticUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}`: Updates the details of the Diagnostic specified by its identifier.
- `DiagnosticGetEntityTag` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}`: Gets the entity state (Etag) version of the Diagnostic specified by its identifier.
- `DiagnosticLoggerListByService` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}/loggers`: Lists all loggers associated with the specified Diagnostic of the API Management service instance.
- `DiagnosticLoggerCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}/loggers/{loggerid}`: Attaches a logger to a diagnostic.
- `DiagnosticLoggerDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}/loggers/{loggerid}`: Deletes the specified Logger from Diagnostic.
- `DiagnosticLoggerCheckEntityExists` — `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}/loggers/{loggerid}`: Checks that logger entity specified by identifier is associated with the diagnostics entity.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-apimanagement-apimdiagnostics-2018-01-01-swagger/`.
