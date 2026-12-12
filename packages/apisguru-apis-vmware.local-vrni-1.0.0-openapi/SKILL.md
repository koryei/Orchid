---
name: apisguru-apis-vmware-local-vrni-1-0-0-openapi
description: Call the vRealize Network Insight API Reference API (version 1.0.0, 161 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vmware.local-vrni-1.0.0-openapi. Use when a task mentions vRealize Network Insight API Reference or operations such as create, delete, listAristaSwitches.
---

# vRealize Network Insight API Reference

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the vRealize Network Insight API Reference API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vmware.local-vrni-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vmware.local-vrni-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://vmware.local`.
4. Authentication: API key (`ApiKeyAuth`).

## Operations (25 of 161 shown)

- `create` — `POST /auth/token`: Create an auth token
- `delete` — `DELETE /auth/token`: Delete an auth token.
- `listAristaSwitches` — `GET /data-sources/arista-switches`: List arista switch data sources
- `addAristaSwitch` — `POST /data-sources/arista-switches`: Create an arista switch data source
- `getAristaSwitch` — `GET /data-sources/arista-switches/{id}`: Show arista switch data source details
- `updateAristaSwitch` — `PUT /data-sources/arista-switches/{id}`: Update an arista switch data source
- `deleteAristaSwitch` — `DELETE /data-sources/arista-switches/{id}`: Delete an arista switch data source
- `disableAristaSwitch` — `POST /data-sources/arista-switches/{id}/disable`: Disable an arista switch data source
- `enableAristaSwitch` — `POST /data-sources/arista-switches/{id}/enable`: Enable an arista switch data source
- `getAristaSwitchSnmpConfig` — `GET /data-sources/arista-switches/{id}/snmp-config`: Show snmp config for arista switch data source
- `updateAristaSwitchSnmpConfig` — `PUT /data-sources/arista-switches/{id}/snmp-config`: Update snmp config for arista switch data source
- `listBrocadeSwitches` — `GET /data-sources/brocade-switches`: List brocade switch data sources
- `addBrocadeSwitch` — `POST /data-sources/brocade-switches`: Create a brocade switch data source
- `getBrocadeSwitch` — `GET /data-sources/brocade-switches/{id}`: Show brocade switch data source details
- `updateBrocadeSwitch` — `PUT /data-sources/brocade-switches/{id}`: Update a brocade switch data source
- `deleteBrocadeSwitch` — `DELETE /data-sources/brocade-switches/{id}`: Delete a brocade switch data source
- `disableBrocadeSwitch` — `POST /data-sources/brocade-switches/{id}/disable`: Disable a brocade switch data source
- `enableBrocadeSwitch` — `POST /data-sources/brocade-switches/{id}/enable`: Enable a brocade switch data source
- `getBrocadeSwitchSnmpConfig` — `GET /data-sources/brocade-switches/{id}/snmp-config`: Show snmp config for brocade switch data source
- `updateBrocadeSwitchSnmpConfig` — `PUT /data-sources/brocade-switches/{id}/snmp-config`: Update snmp config for brocade switch data source
- `listCheckpointFirewalls` — `GET /data-sources/checkpoint-firewalls`: List checkpoint firewall data sources
- `addCheckpointFirewall` — `POST /data-sources/checkpoint-firewalls`: Create a checkpoint firewall
- `getCheckpointFirewall` — `GET /data-sources/checkpoint-firewalls/{id}`: Show checkpoint firewall data source details
- `updateCheckpointFirewall` — `PUT /data-sources/checkpoint-firewalls/{id}`: Update a checkpoint firewall data source
- `deleteCheckpointFirewall` — `DELETE /data-sources/checkpoint-firewalls/{id}`: Delete a checkpoint firewall data source

## Verify

Run `bun test` inside `packages/apisguru-apis-vmware.local-vrni-1.0.0-openapi/`.
