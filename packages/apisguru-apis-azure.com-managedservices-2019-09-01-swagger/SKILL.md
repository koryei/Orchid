---
name: apisguru-apis-azure-com-managedservices-2019-09-01-swagger
description: Call the ManagedServicesClient API (version 2019-09-01, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-managedservices-2019-09-01-swagger. Use when a task mentions ManagedServicesClient or operations such as OperationsList, MarketplaceRegistrationDefinitionsList, MarketplaceRegistrationDefinitionsGet.
---

# ManagedServicesClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ManagedServicesClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-managedservices-2019-09-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-managedservices-2019-09-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (11)

- `OperationsList` — `GET /providers/Microsoft.ManagedServices/operations`: Gets a list of the operations.
- `MarketplaceRegistrationDefinitionsList` — `GET /{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions`: Gets a list of the marketplace registration definitions for the marketplace identifier.
- `MarketplaceRegistrationDefinitionsGet` — `GET /{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions/{marketplaceIdentifier}`: Get the marketplace registration definition for the marketplace identifier.
- `RegistrationAssignmentsList` — `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments`: Gets a list of the registration assignments.
- `RegistrationAssignmentsGet` — `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`: Gets the details of specified registration assignment.
- `RegistrationAssignmentsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`: Creates or updates a registration assignment.
- `RegistrationAssignmentsDelete` — `DELETE /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`: Deletes the specified registration assignment.
- `RegistrationDefinitionsList` — `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions`: Gets a list of the registration definitions.
- `RegistrationDefinitionsGet` — `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`: Gets the registration definition details.
- `RegistrationDefinitionsCreateOrUpdate` — `PUT /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`: Creates or updates a registration definition.
- `RegistrationDefinitionsDelete` — `DELETE /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`: Deletes the registration definition.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-managedservices-2019-09-01-swagger/`.
