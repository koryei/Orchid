---
name: apisguru-apis-rudder-example-local-17-openapi
description: Call the Rudder API API (version 17, 150 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-rudder.example.local-17-openapi. Use when a task mentions Rudder API or operations such as listChangeRequests, export, import.
---

# Rudder API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Rudder API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-rudder.example.local-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-rudder.example.local-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://rudder.example.local/rudder/api/latest`.
4. Authentication: API key (`API-Tokens`).

## Operations (25 of 150 shown)

- `listChangeRequests` — `GET /api/changeRequests`: List all change requests
- `export` — `GET /archives/export`: Get a ZIP archive of the requested items and their dependencies
- `import` — `POST /archives/import`: Import a ZIP archive of policies into Rudder
- `getBrandingConf` — `GET /branding`: Get branding configuration
- `updateBRandingConf` — `POST /branding`: Update web interface customization
- `reloadBrandingConf` — `POST /branding/reload`: Reload branding file
- `allCampaigns` — `GET /campaigns`: Get all campaigns details
- `saveCampaign` — `POST /campaigns`: Save a campaign
- `getAllCampaignEvents` — `GET /campaigns/events`: Get all campaign events
- `getCampaignEvent` — `GET /campaigns/events/{id}`: Get a campaign event details
- `saveCampaignEvent` — `POST /campaigns/events/{id}`: Update an existing event
- `deleteCampaignEvent` — `DELETE /campaigns/events/{id}`: Delete a campaign event details
- `getCampaign` — `GET /campaigns/{id}`: Get a campaign details
- `deleteCampaign` — `DELETE /campaigns/{id}`: Delete a campaign
- `getEventsCampaign` — `GET /campaigns/{id}/events`: Get campaign events for a campaign
- `scheduleCampaign` — `POST /campaigns/{id}/schedule`: Schedule a campaign event for a campaign
- `changeRequestDetails` — `GET /changeRequests/{changeRequestId}`: Get a change request details
- `updateChangeRequest` — `POST /changeRequests/{changeRequestId}`: Update a request details
- `declineChangeRequest` — `DELETE /changeRequests/{changeRequestId}`: Decline a request details
- `acceptChangeRequest` — `POST /changeRequests/{changeRequestId}/accept`: Accept a request details
- `getGlobalCompliance` — `GET /compliance`: Global compliance
- `getDirectivesCompliance` — `GET /compliance/directives`: Compliance details for all directives
- `getDirectiveComplianceId` — `GET /compliance/directives/{directiveId}`: Compliance details by directive
- `getNodesCompliance` — `GET /compliance/nodes`: Compliance details for all nodes
- `getNodeCompliance` — `GET /compliance/nodes/{nodeId}`: Compliance details by node

## Verify

Run `bun test` inside `packages/apisguru-apis-rudder.example.local-17-openapi/`.
