---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-170a1
description: Call the ApiManagementClient API (version 2017-03-01, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimemailtemplate. Use when a task mentions ApiManagementClient or operations such as EmailTemplateList, EmailTemplateGet, EmailTemplateCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimemailtemplate/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimemailtemplate/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (5)

- `EmailTemplateList` — `GET /templates`: Lists a collection of properties defined within a service instance.
- `EmailTemplateGet` — `GET /templates/{templateName}`: Gets the details of the email template specified by its identifier.
- `EmailTemplateCreateOrUpdate` — `PUT /templates/{templateName}`: Updates an Email Template.
- `EmailTemplateDelete` — `DELETE /templates/{templateName}`: Reset the Email Template to default template provided by the API Management service instance.
- `EmailTemplateUpdate` — `PATCH /templates/{templateName}`: Updates the specific Email Template.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimemailtemplate/`.
