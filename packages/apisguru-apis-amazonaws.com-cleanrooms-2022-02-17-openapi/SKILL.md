---
name: apisguru-apis-amazonaws-com-cleanrooms-2022-02-17-openapi
description: Call the AWS Clean Rooms Service API (version 2022-02-17, 45 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cleanrooms-2022-02-17-openapi. Use when a task mentions AWS Clean Rooms Service or operations such as BatchGetCollaborationAnalysisTemplate, BatchGetSchema, ListAnalysisTemplates.
---

# AWS Clean Rooms Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Clean Rooms Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cleanrooms-2022-02-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cleanrooms-2022-02-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cleanrooms.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 45 shown)

- `BatchGetCollaborationAnalysisTemplate` — `POST /collaborations/{collaborationIdentifier}/batch-analysistemplates`: Retrieves multiple analysis templates within a collaboration by their Amazon Resource Names (ARNs).
- `BatchGetSchema` — `POST /collaborations/{collaborationIdentifier}/batch-schema`: Retrieves multiple schemas by their identifiers.
- `ListAnalysisTemplates` — `GET /memberships/{membershipIdentifier}/analysistemplates`: Lists analysis templates that the caller owns.
- `CreateAnalysisTemplate` — `POST /memberships/{membershipIdentifier}/analysistemplates`: Creates a new analysis template.
- `ListCollaborations` — `GET /collaborations`: Lists collaborations the caller owns, is active in, or has been invited to.
- `CreateCollaboration` — `POST /collaborations`: Creates a new collaboration.
- `ListConfiguredTables` — `GET /configuredTables`: Lists configured tables.
- `CreateConfiguredTable` — `POST /configuredTables`: Creates a new configured table resource.
- `CreateConfiguredTableAnalysisRule` — `POST /configuredTables/{configuredTableIdentifier}/analysisRule`: Creates a new analysis rule for a configured table.
- `ListConfiguredTableAssociations` — `GET /memberships/{membershipIdentifier}/configuredTableAssociations`: Lists configured table associations for a membership.
- `CreateConfiguredTableAssociation` — `POST /memberships/{membershipIdentifier}/configuredTableAssociations`: Creates a configured table association.
- `ListMemberships` — `GET /memberships`: Lists all memberships resources within the caller's account.
- `CreateMembership` — `POST /memberships`: Creates a membership for a specific collaboration identifier and joins the collaboration.
- `GetAnalysisTemplate` — `GET /memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}`: Retrieves an analysis template.
- `DeleteAnalysisTemplate` — `DELETE /memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}`: Deletes an analysis template.
- `UpdateAnalysisTemplate` — `PATCH /memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}`: Updates the analysis template metadata.
- `GetCollaboration` — `GET /collaborations/{collaborationIdentifier}`: Returns metadata about a collaboration.
- `DeleteCollaboration` — `DELETE /collaborations/{collaborationIdentifier}`: Deletes a collaboration.
- `UpdateCollaboration` — `PATCH /collaborations/{collaborationIdentifier}`: Updates collaboration metadata and can only be called by the collaboration owner.
- `GetConfiguredTable` — `GET /configuredTables/{configuredTableIdentifier}`: Retrieves a configured table.
- `DeleteConfiguredTable` — `DELETE /configuredTables/{configuredTableIdentifier}`: Deletes a configured table.
- `UpdateConfiguredTable` — `PATCH /configuredTables/{configuredTableIdentifier}`: Updates a configured table.
- `GetConfiguredTableAnalysisRule` — `GET /configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}`: Retrieves a configured table analysis rule.
- `DeleteConfiguredTableAnalysisRule` — `DELETE /configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}`: Deletes a configured table analysis rule.
- `UpdateConfiguredTableAnalysisRule` — `PATCH /configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}`: Updates a configured table analysis rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cleanrooms-2022-02-17-openapi/`.
