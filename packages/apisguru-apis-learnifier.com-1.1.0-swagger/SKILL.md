---
name: apisguru-apis-learnifier-com-1-1-0-swagger
description: Call the Learnifier API (version 1.1.0, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-learnifier.com-1.1.0-swagger. Use when a task mentions Learnifier or operations such as GET /coursedesigns, GET /extorgunit, GET /extparticipation.
---

# Learnifier

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Learnifier API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-learnifier.com-1.1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-learnifier.com-1.1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://learnifier.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 34 shown)

- `GET /coursedesigns`: Lists all global course design templates
- `GET /extorgunit`: Get Organization Unit with External Id
- `GET /extparticipation`: Gets a participation by external id
- `GET /extproject`: Gets Organization Unit by external id
- `GET /extuser`: Gets a user by external id
- `GET /globalusergroups`: List Global User Groups.
- `GET /globalusergroups/{groupid}/members`: List of all users in group.
- `GET /orgunits`: Organization Units
- `POST /orgunits`: Adds an Organization Unit
- `GET /orgunits/{orgid}`: Get Organization Unit
- `PATCH /orgunits/{orgid}`: Updates an Organization Unit
- `GET /orgunits/{orgid}/projects`: Organization Unit Projects
- `POST /orgunits/{orgid}/projects`: Create project
- `GET /orgunits/{orgid}/projects/{projectid}`: Project information
- `DELETE /orgunits/{orgid}/projects/{projectid}`: Deletes the project
- `PATCH /orgunits/{orgid}/projects/{projectid}`: Update project information
- `GET /orgunits/{orgid}/projects/{projectid}/participants`: Project participants
- `POST /orgunits/{orgid}/projects/{projectid}/participants`: Add participant
- `DELETE /orgunits/{orgid}/projects/{projectid}/participants/${participantId}`: Deletes a participant
- `POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/activate`: Activate participant
- `POST /orgunits/{orgid}/projects/{projectid}/participants/${participantId}/loginlink`: Participant login link
- `GET /orgunits/{orgid}/projects/{projectid}/teammembers`: Project team members
- `GET /orgunits/{orgid}/usergroups`: List User Groups.
- `POST /orgunits/{orgid}/usergroups`: Create a User Group.
- `GET /orgunits/{orgid}/usergroups/{groupid}`: Get user group

## Verify

Run `bun test` inside `packages/apisguru-apis-learnifier.com-1.1.0-swagger/`.
