---
name: apisguru-apis-twilio-com-twilio-numbers-v2-1-55-0-openapi
description: Call the Twilio - Numbers API (version 1.55.0, 41 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilionumbersv2-1.55.0-openapi. Use when a task mentions Twilio - Numbers or operations such as ListAuthorizationDocument, CreateAuthorizationDocument, FetchAuthorizationDocument.
---

# Twilio - Numbers

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Numbers API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_numbers_v2-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_numbers_v2-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://numbers.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 41 shown)

- `ListAuthorizationDocument` — `GET /v2/HostedNumber/AuthorizationDocuments`: Retrieve a list of AuthorizationDocuments belonging to the account initiating the request.
- `CreateAuthorizationDocument` — `POST /v2/HostedNumber/AuthorizationDocuments`: Create an AuthorizationDocument for authorizing the hosting of phone number capabilities on…
- `FetchAuthorizationDocument` — `GET /v2/HostedNumber/AuthorizationDocuments/{Sid}`: Fetch a specific AuthorizationDocument.
- `DeleteAuthorizationDocument` — `DELETE /v2/HostedNumber/AuthorizationDocuments/{Sid}`: Cancel the AuthorizationDocument request.
- `ListDependentHostedNumberOrder` — `GET /v2/HostedNumber/AuthorizationDocuments/{SigningDocumentSid}/DependentHostedNumberOrders`: Retrieve a list of dependent HostedNumberOrders belonging to the AuthorizationDocument.
- `ListHostedNumberOrder` — `GET /v2/HostedNumber/Orders`: Retrieve a list of HostedNumberOrders belonging to the account initiating the request.
- `CreateHostedNumberOrder` — `POST /v2/HostedNumber/Orders`: Host a phone number's capability on Twilio's platform.
- `FetchBulkHostedNumberOrder` — `GET /v2/HostedNumber/Orders/Bulk/{BulkHostingSid}`: Fetch a specific BulkHostedNumberOrder.
- `FetchHostedNumberOrder` — `GET /v2/HostedNumber/Orders/{Sid}`: Fetch a specific HostedNumberOrder.
- `DeleteHostedNumberOrder` — `DELETE /v2/HostedNumber/Orders/{Sid}`: Cancel the HostedNumberOrder (only available when the status is in received).
- `ListBundle` — `GET /v2/RegulatoryCompliance/Bundles`: Retrieve a list of all Bundles for an account.
- `CreateBundle` — `POST /v2/RegulatoryCompliance/Bundles`: Create a new Bundle.
- `ListBundleCopy` — `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies`: Retrieve a list of all Bundles Copies for a Bundle.
- `CreateBundleCopy` — `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies`: Creates a new copy of a Bundle.
- `ListEvaluation` — `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations`: Retrieve a list of Evaluations associated to the Bundle resource.
- `CreateEvaluation` — `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations`: Creates an evaluation for a bundle
- `FetchEvaluation` — `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/Evaluations/{Sid}`: Fetch specific Evaluation Instance.
- `ListItemAssignment` — `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments`: Retrieve a list of all Assigned Items for an account.
- `CreateItemAssignment` — `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments`: Create a new Assigned Item.
- `FetchItemAssignment` — `GET /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}`: Fetch specific Assigned Item Instance.
- `DeleteItemAssignment` — `DELETE /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments/{Sid}`: Remove an Assignment Item Instance.
- `CreateReplaceItems` — `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems`: Replaces all bundle items in the target bundle (specified in the path) with all the bundle items…
- `FetchBundle` — `GET /v2/RegulatoryCompliance/Bundles/{Sid}`: Fetch a specific Bundle instance.
- `UpdateBundle` — `POST /v2/RegulatoryCompliance/Bundles/{Sid}`: Updates a Bundle in an account.
- `DeleteBundle` — `DELETE /v2/RegulatoryCompliance/Bundles/{Sid}`: Delete a specific Bundle.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_numbers_v2-1.55.0-openapi/`.
