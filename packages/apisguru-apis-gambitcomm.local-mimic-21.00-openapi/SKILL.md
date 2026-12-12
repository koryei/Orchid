---
name: apisguru-apis-gambitcomm-local-mimic-21-00-openapi
description: Call the MIMIC REST API API (version 21.00, 356 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gambitcomm.local-mimic-21.00-openapi. Use when a task mentions MIMIC REST API or operations such as accessadd, accessdel, accessgetacldb.
---

# MIMIC REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the MIMIC REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gambitcomm.local-mimic-21.00-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gambitcomm.local-mimic-21.00-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://gambitcomm.local`.
4. Authentication: HTTP Basic (`basicAuth`).

## Operations (25 of 356 shown)

- `accessadd` — `POST /mimic/access/add/{user}/{agents}/{mask}`: Adds/Overwrites the user entry in the access control database.
- `accessdel` — `DELETE /mimic/access/del/{user}`: Clears a users entry from access control database.
- `accessgetacldb` — `GET /mimic/access/get/acldb`: Returns the current access control database in use.
- `accessgetadmindir` — `GET /mimic/access/get/admindir`: Returns the current admin directory.
- `accessgetadminuser` — `GET /mimic/access/get/adminuser`: Returns the current administrator.
- `accessgetenabled` — `GET /mimic/access/get/enabled`: Returns the state of access control checking.
- `accesslist` — `GET /mimic/access/list`: Returns an array of entries.
- `accessload` — `PUT /mimic/access/load/{filename}`: Loads the specified file for access control data.
- `accesssave` — `PUT /mimic/access/save/{filename}`: Saves current access control data in specified file.
- `accesssetacldb` — `PUT /mimic/access/set/acldb/{databaseName}`: Allows setting the name of the current access control database.
- `accesssetenabled` — `PUT /mimic/access/set/enabled/{enabledOrNot}`: Allows the user to enable/disable the access control check.
- `new` — `POST /mimic/agent/{agentNum}/add/{IP}`: Add an agent.
- `fromadd` — `POST /mimic/agent/{agentNum}/from/add/{IP}/{port}`: Add a source address that the agent will accept messages from.
- `fromdel` — `DELETE /mimic/agent/{agentNum}/from/delete/{IP}/{port}`: delete a source address that the agent will accept messages from.
- `fromlist` — `GET /mimic/agent/{agentNum}/from/list`: List the source addresses that the agent will accept messages from.
- `getchanged` — `GET /mimic/agent/{agentNum}/get/changed`: has the agent value space changed?
- `getconfigchanged` — `GET /mimic/agent/{agentNum}/get/config_changed`: has the lab configuration changed?
- `getdelay` — `GET /mimic/agent/{agentNum}/get/delay`: one-way transit delay in msec.
- `getdrops` — `GET /mimic/agent/{agentNum}/get/drops`: drop rate (every N-th PDU). 0 means no drops.
- `gethost` — `GET /mimic/agent/{agentNum}/get/host`: host address of the agent.
- `getinformtimeout` — `GET /mimic/agent/{agentNum}/get/inform_timeout`: timeout in seconds for retransmitting INFORM PDUs.
- `getinterface` — `GET /mimic/agent/{agentNum}/get/interface`: network interface card for the agent.
- `getmask` — `GET /mimic/agent/{agentNum}/get/mask`: subnet mask of the agent.
- `getmibs` — `GET /mimic/agent/{agentNum}/get/mibs`: set of MIBs, simulations and scenarios
- `getnumberstarts` — `GET /mimic/agent/{agentNum}/get/num_starts`: number of starts for the agent.

## Verify

Run `bun test` inside `packages/apisguru-apis-gambitcomm.local-mimic-21.00-openapi/`.
