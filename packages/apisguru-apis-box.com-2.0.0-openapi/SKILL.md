---
name: apisguru-apis-box-com-2-0-0-openapi
description: Call the Box Platform API API (version 2.0.0, 260 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-box.com-2.0.0-openapi. Use when a task mentions Box Platform API or operations such as getauthorize, getcollaborationwhitelistentries, postcollaborationwhitelistentries.
---

# Box Platform API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Box Platform API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-box.com-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-box.com-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.box.com/2.0`.
4. Authentication: OAuth 2.0 (`OAuth2Security`).

## Operations (25 of 260 shown)

- `getauthorize` — `GET /authorize`: Authorize user
- `getcollaborationwhitelistentries` — `GET /collaboration_whitelist_entries`: List allowed collaboration domains
- `postcollaborationwhitelistentries` — `POST /collaboration_whitelist_entries`: Add domain to list of allowed collaboration domains
- `getcollaborationwhitelistentriesid` — `GET /collaboration_whitelist_entries/{collaboration_whitelist_entry_id}`: Get allowed collaboration domain
- `deletecollaborationwhitelistentriesid` — `DELETE /collaboration_whitelist_entries/{collaboration_whitelist_entry_id}`: Remove domain from list of allowed collaboration domains
- `getcollaborationwhitelistexempttargets` — `GET /collaboration_whitelist_exempt_targets`: List users exempt from collaboration domain restrictions
- `postcollaborationwhitelistexempttargets` — `POST /collaboration_whitelist_exempt_targets`: Create user exemption from collaboration domain restrictions
- `getcollaborationwhitelistexempttargetsid` — `GET /collaboration_whitelist_exempt_targets/{collaboration_whitelist_exempt_target_id}`: Get user exempt from collaboration domain restrictions
- `deletecollaborationwhitelistexempttargetsid` — `DELETE /collaboration_whitelist_exempt_targets/{collaboration_whitelist_exempt_target_id}`: Remove user from list of users exempt from domain restrictions
- `getcollaborations` — `GET /collaborations`: List pending collaborations
- `postcollaborations` — `POST /collaborations`: Create collaboration
- `getcollaborationsid` — `GET /collaborations/{collaboration_id}`: Get collaboration
- `putcollaborationsid` — `PUT /collaborations/{collaboration_id}`: Update collaboration
- `deletecollaborationsid` — `DELETE /collaborations/{collaboration_id}`: Remove collaboration
- `getcollections` — `GET /collections`: List all collections
- `getcollectionsiditems` — `GET /collections/{collection_id}/items`: List collection items
- `postcomments` — `POST /comments`: Create comment
- `getcommentsid` — `GET /comments/{comment_id}`: Get comment
- `putcommentsid` — `PUT /comments/{comment_id}`: Update comment
- `deletecommentsid` — `DELETE /comments/{comment_id}`: Remove comment
- `getdevicepinnersid` — `GET /device_pinners/{device_pinner_id}`: Get device pin
- `deletedevicepinnersid` — `DELETE /device_pinners/{device_pinner_id}`: Remove device pin
- `getenterprisesiddevicepinners` — `GET /enterprises/{enterprise_id}/device_pinners`: List enterprise device pins
- `getevents` — `GET /events`: List user and enterprise events
- `optionsevents` — `OPTIONS /events`: Get events long poll endpoint

## Verify

Run `bun test` inside `packages/apisguru-apis-box.com-2.0.0-openapi/`.
