---
name: apisguru-apis-pdfgeneratorapi-com-3-1-1-openapi
description: Call the PDF Generator API API (version 3.1.1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pdfgeneratorapi.com-3.1.1-openapi. Use when a task mentions PDF Generator API or operations such as getTemplates, createTemplate, mergeTemplates.
---

# PDF Generator API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PDF Generator API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pdfgeneratorapi.com-3.1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pdfgeneratorapi.com-3.1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://us1.pdfgeneratorapi.com/api/v3`.
4. Authentication: HTTP Bearer (`JSONWebTokenAuth`).

## Operations (11)

- `getTemplates` — `GET /templates`: Get templates
- `createTemplate` — `POST /templates`: Create template
- `mergeTemplates` — `POST /templates/output`: Generate document (multiple templates)
- `getTemplate` — `GET /templates/templateId`: Get template
- `updateTemplate` — `PUT /templates/templateId`: Update template
- `deleteTemplate` — `DELETE /templates/templateId`: Delete template
- `copyTemplate` — `POST /templates/templateId/copy`: Copy template
- `getEditorUrl` — `POST /templates/templateId/editor`: Open editor
- `mergeTemplate` — `POST /templates/templateId/output`: Generate document
- `getWorkspace` — `GET /workspaces/workspaceId`: Get workspace
- `deleteWorkspace` — `DELETE /workspaces/workspaceId`: Delete workspace

## Verify

Run `bun test` inside `packages/apisguru-apis-pdfgeneratorapi.com-3.1.1-openapi/`.
