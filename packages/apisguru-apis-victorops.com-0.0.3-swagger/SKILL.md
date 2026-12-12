---
name: apisguru-apis-victorops-com-0-0-3-swagger
description: Call the VictorOps API (version 0.0.3, 72 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-victorops.com-0.0.3-swagger. Use when a task mentions VictorOps or operations such as GET /api-public/v1/alerts/{uuid}, GET /api-public/v1/incidents, POST /api-public/v1/incidents.
---

# VictorOps

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VictorOps API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-victorops.com-0.0.3-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-victorops.com-0.0.3-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.victorops.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 72 shown)

- `GET /api-public/v1/alerts/{uuid}`: Retrieve alert details.
- `GET /api-public/v1/incidents`: Get current incident information
- `POST /api-public/v1/incidents`: Create a new incident
- `PATCH /api-public/v1/incidents/ack`: Acknowledge an incident or list of incidents
- `PATCH /api-public/v1/incidents/byUser/ack`: Acknowledge all incidents for which a user was paged.
- `PATCH /api-public/v1/incidents/byUser/resolve`: Resolve all incidents for which a user was paged.
- `POST /api-public/v1/incidents/reroute`: Reroute one or more incidents to one or more new routable destinations.
- `PATCH /api-public/v1/incidents/resolve`: Resolve an incident or list of incidents
- `GET /api-public/v1/maintenancemode`: Get an organization's current maintenance mode state
- `POST /api-public/v1/maintenancemode/start`: Start maintenance mode for routing keys
- `PUT /api-public/v1/maintenancemode/{maintenancemodeid}/end`: End maintenance mode for routing keys
- `GET /api-public/v1/oncall/current`: Get an organization's on-call users
- `GET /api-public/v1/org/routing-keys`: List routing keys with associated teams
- `GET /api-public/v1/overrides`: List the scheduled overrides
- `POST /api-public/v1/overrides`: Creates a new scheduled override
- `GET /api-public/v1/overrides/{publicId}`: Get the specified scheduled override
- `DELETE /api-public/v1/overrides/{publicId}`: Deletes a scheduled override
- `GET /api-public/v1/overrides/{publicId}/assignments`: Get the specified scheduled override
- `GET /api-public/v1/overrides/{publicId}/assignments/{policySlug}`: Get the specified scheduled override assignment
- `PUT /api-public/v1/overrides/{publicId}/assignments/{policySlug}`: Update the scheduled override assignment
- `DELETE /api-public/v1/overrides/{publicId}/assignments/{policySlug}`: Delete the scheduled override assignment
- `GET /api-public/v1/policies`: Get escalation policy info
- `GET /api-public/v1/policies/types/contacts`: Get the available contact types
- `GET /api-public/v1/policies/types/notifications`: Get the available notification types
- `GET /api-public/v1/policies/types/timeouts`: Get the available timeout values

## Verify

Run `bun test` inside `packages/apisguru-apis-victorops.com-0.0.3-swagger/`.
