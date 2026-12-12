---
name: apisguru-apis-sendgrid-com-1-0-0-openapi
description: Call the Email Activity (beta) API (version 1.0.0, 334 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-sendgrid.com-1.0.0-openapi. Use when a task mentions Email Activity (beta) or operations such as GETaccesssettings-activity, GETaccesssettings-whitelist, POSTaccesssettings-whitelist.
---

# Email Activity (beta)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Email Activity (beta) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-sendgrid.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-sendgrid.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.sendgrid.com/v3`.
4. Authentication: API key (`Authorization`).

## Operations (25 of 334 shown)

- `GETaccesssettings-activity` — `GET /access_settings/activity`: Retrieve all recent access attempts
- `GETaccesssettings-whitelist` — `GET /access_settings/whitelist`: Retrieve a list of currently allowed IPs
- `POSTaccesssettings-whitelist` — `POST /access_settings/whitelist`: Add one or more IPs to the allow list
- `DELETEaccesssettings-whitelist` — `DELETE /access_settings/whitelist`: Remove one or more IPs from the allow list
- `GETaccesssettings-whitelist-ruleid` — `GET /access_settings/whitelist/{rule_id}`: Retrieve a specific allowed IP
- `DELETEaccesssettings-whitelist-ruleid` — `DELETE /access_settings/whitelist/{rule_id}`: Remove a specific IP from the allowed list
- `GETalerts` — `GET /alerts`: Retrieve all alerts
- `POSTalerts` — `POST /alerts`: Create a new Alert
- `GETalerts-alertid` — `GET /alerts/{alert_id}`: Retrieve a specific alert
- `DELETEalerts-alertid` — `DELETE /alerts/{alert_id}`: Delete an alert
- `PATCHalerts-alertid` — `PATCH /alerts/{alert_id}`: Update an alert
- `GETapikeys` — `GET /api_keys`: Retrieve all API Keys belonging to the authenticated user
- `create-api-keys` — `POST /api_keys`: Create API keys
- `GETapikeys-apikeyid` — `GET /api_keys/{api_key_id}`: Retrieve an existing API Key
- `PUTapikeys-apikeyid` — `PUT /api_keys/{api_key_id}`: Update API key name and scopes
- `DELETEapikeys-apikeyid` — `DELETE /api_keys/{api_key_id}`: Delete API keys
- `PATCHapikeys-apikeyid` — `PATCH /api_keys/{api_key_id}`: Update API key name
- `GETasm-groups` — `GET /asm/groups`: Retrieve all suppression groups associated with the user.
- `POSTasm-groups` — `POST /asm/groups`: Create a new suppression group
- `GETasm-groups-groupid` — `GET /asm/groups/{group_id}`: Get information on a single suppression group.
- `DELETEasm-groups-groupid` — `DELETE /asm/groups/{group_id}`: Delete a Suppression Group
- `PATCHasm-groups-groupid` — `PATCH /asm/groups/{group_id}`: Update a suppression group.
- `GETasm-groups-groupid-suppressions` — `GET /asm/groups/{group_id}/suppressions`: Retrieve all suppressions for a suppression group
- `POSTasm-groups-groupid-suppressions` — `POST /asm/groups/{group_id}/suppressions`: Add suppressions to a suppression group
- `POSTasm-groups-groupid-suppressions-search` — `POST /asm/groups/{group_id}/suppressions/search`: Search for suppressions within a group

## Verify

Run `bun test` inside `packages/apisguru-apis-sendgrid.com-1.0.0-openapi/`.
