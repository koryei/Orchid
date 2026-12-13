---
name: apisguru-apis-amazonaws-com-connectcases-2022-10-03-openapi
description: Call the Amazon Connect Cases API (version 2022-10-03, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-connectcases-2022-10-03-openapi. Use when a task mentions Amazon Connect Cases or operations such as BatchGetField, BatchPutFieldOptions, CreateCase.
---

# Amazon Connect Cases

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Connect Cases API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-connectcases-2022-10-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-connectcases-2022-10-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cases.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `BatchGetField` — `POST /domains/{domainId}/fields-batch`: Returns the description for the list of fields in the request parameters.
- `BatchPutFieldOptions` — `PUT /domains/{domainId}/fields/{fieldId}/options`: Creates and updates a set of field options for a single select field in a Cases domain.
- `CreateCase` — `POST /domains/{domainId}/cases`: Creates a case in the specified Cases domain.
- `CreateDomain` — `POST /domains`: Creates a domain, which is a container for all case data, such as cases, fields, templates and…
- `CreateField` — `POST /domains/{domainId}/fields`: Creates a field in the Cases domain.
- `CreateLayout` — `POST /domains/{domainId}/layouts`: Creates a layout in the Cases domain.
- `CreateRelatedItem` — `POST /domains/{domainId}/cases/{caseId}/related-items/`: Creates a related item (comments, tasks, and contacts) and associates it with a case.
- `CreateTemplate` — `POST /domains/{domainId}/templates`: Creates a template in the Cases domain.
- `GetDomain` — `POST /domains/{domainId}`: Returns information about a specific domain if it exists.
- `DeleteDomain` — `DELETE /domains/{domainId}`: Deletes a Cases domain.
- `UpdateCase` — `PUT /domains/{domainId}/cases/{caseId}`: Updates the values of fields on a case.
- `GetCase` — `POST /domains/{domainId}/cases/{caseId}`: Returns information about a specific case if it exists.
- `PutCaseEventConfiguration` — `PUT /domains/{domainId}/case-event-configuration`: API for adding case event publishing configuration
- `GetCaseEventConfiguration` — `POST /domains/{domainId}/case-event-configuration`: Returns the case event publishing configuration.
- `UpdateLayout` — `PUT /domains/{domainId}/layouts/{layoutId}`: Updates the attributes of an existing layout.
- `GetLayout` — `POST /domains/{domainId}/layouts/{layoutId}`: Returns the details for the requested layout.
- `UpdateTemplate` — `PUT /domains/{domainId}/templates/{templateId}`: Updates the attributes of an existing template.
- `GetTemplate` — `POST /domains/{domainId}/templates/{templateId}`: Returns the details for the requested template.
- `ListCasesForContact` — `POST /domains/{domainId}/list-cases-for-contact`: Lists cases for a given contact.
- `ListDomains` — `POST /domains-list`: Lists all cases domains in the Amazon Web Services account.
- `ListFieldOptions` — `POST /domains/{domainId}/fields/{fieldId}/options-list`: Lists all of the field options for a field identifier in the domain.
- `ListFields` — `POST /domains/{domainId}/fields-list`: Lists all fields in a Cases domain.
- `ListLayouts` — `POST /domains/{domainId}/layouts-list`: Lists all layouts in the given cases domain.
- `ListTagsForResource` — `GET /tags/{arn}`: Lists tags for a resource.
- `TagResource` — `POST /tags/{arn}`: Adds tags to a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-connectcases-2022-10-03-openapi/`.
