---
name: apisguru-apis-callcontrol-com-2015-11-01-swagger
description: Call the Call Control API API (version 2015-11-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-callcontrol.com-2015-11-01-swagger. Use when a task mentions Call Control API or operations such as ComplaintsComplaints, EnterpriseApiGetUser, EnterpriseApiShouldBlock.
---

# Call Control API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Call Control API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-callcontrol.com-2015-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-callcontrol.com-2015-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.callcontrol.com`.
4. Authentication: API key (`apiKey`).

## Operations (6)

- `ComplaintsComplaints` — `GET /api/2015-11-01/Complaints/{phoneNumber}`: Complaints: Free service (with registration), providing community and government complaint lookup…
- `EnterpriseApiGetUser` — `GET /api/2015-11-01/Enterprise/GetUser/{phoneNumber}`: Enterprise GET: GetUser Returns the current information from the user; try 12066194123 as demo
- `EnterpriseApiShouldBlock` — `GET /api/2015-11-01/Enterprise/ShouldBlock/{phoneNumber}/{userPhoneNumber}`: Enterprise GET: ShouldBlock Simple Enteprise which returns a call block proceed decision.
- `EnterpriseApiUpsertUser` — `POST /api/2015-11-01/Enterprise/UpsertUser`: UpsertUser: insert or update all properties from a user PhoneNumber WhiteList (list of phone…
- `ReputationReport` — `POST /api/2015-11-01/Report`: Report: report spam calls received to better tune our algorithms based upon spam calls you receive
- `ReputationReputation` — `GET /api/2015-11-01/Reputation/{phoneNumber}`: Reputation: Premium service which returns a reputation informaiton of a phone number via API.

## Verify

Run `bun test` inside `packages/apisguru-apis-callcontrol.com-2015-11-01-swagger/`.
