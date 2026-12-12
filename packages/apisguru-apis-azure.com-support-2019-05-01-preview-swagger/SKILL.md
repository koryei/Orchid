---
name: apisguru-apis-azure-com-support-2019-05-01-preview-swagger
description: Call the Microsoft.Support API (version 2019-05-01-preview, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-support-2019-05-01-preview-swagger. Use when a task mentions Microsoft.Support or operations such as OperationsList, ServicesList, ServicesGet.
---

# Microsoft.Support

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Microsoft.Support API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-support-2019-05-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-support-2019-05-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `OperationsList` — `GET /providers/Microsoft.Support/operations`: This lists all the available Microsoft Support REST API operations.
- `ServicesList` — `GET /providers/Microsoft.Support/services`: Lists all the Azure services available for support ticket creation.
- `ServicesGet` — `GET /providers/Microsoft.Support/services/{serviceName}`: Gets a specific Azure service for support ticket creation.
- `ProblemClassificationsList` — `GET /providers/Microsoft.Support/services/{serviceName}/problemClassifications`: Lists all the problem classifications (categories) available for a specific Azure service.
- `ProblemClassificationsGet` — `GET /providers/Microsoft.Support/services/{serviceName}/problemClassifications/{problemClassificationName}`: Gets the details of a specific problem classification for a specific Azure service.
- `SupportTicketsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Support/checkNameAvailability`: Check the availability of a resource name.
- `SupportTicketsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets`: Lists all the support tickets for an Azure subscription.
- `SupportTicketsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}`: Gets details for a specific support ticket in an Azure subscription.
- `SupportTicketsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}`: Creates a new support ticket for Quota increase, Technical, Billing, and Subscription Management…
- `SupportTicketsUpdate` — `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}`: This API allows you to update the severity level or your contact information in the support ticket.
- `CommunicationsCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/checkNameAvailability`: Check the availability of a resource name.
- `CommunicationsList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications`: Lists all communications (attachments not included) for a support ticket.
- `CommunicationsGet` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}`: Returns details of a specific communication in a support ticket.
- `CommunicationsCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Support/supportTickets/{supportTicketName}/communications/{communicationName}`: Adds a new customer communication to an Azure support ticket.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-support-2019-05-01-preview-swagger/`.
