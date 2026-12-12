---
name: apisguru-apis-peoplegeneratorapi-live-v0-openapi
description: Call the OpenAPI definition API (version v0, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-peoplegeneratorapi.live-v0-openapi. Use when a task mentions OpenAPI definition or operations such as generateAddress, generateAddress1, generateLifeStory1.
---

# OpenAPI definition

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenAPI definition API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-peoplegeneratorapi.live-v0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-peoplegeneratorapi.live-v0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://peoplegeneratorapi.live`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 46 shown)

- `generateAddress` — `GET /api/address`
- `generateAddress1` — `GET /api/address/`
- `generateLifeStory1` — `GET /api/lifestory`
- `generateLifeStory` — `GET /api/lifestory/`
- `getPerson1` — `GET /api/person`
- `getPerson` — `GET /api/person/`
- `age1` — `GET /api/person/age`
- `age` — `GET /api/person/age/`
- `bloodtype1` — `GET /api/person/bloodtype`
- `bloodtype` — `GET /api/person/bloodtype/`
- `creditcardnumber` — `GET /api/person/creditcardnumber`
- `creditcardnumber1` — `GET /api/person/creditcardnumber/`
- `creditscore1` — `GET /api/person/creditscore`
- `creditscore` — `GET /api/person/creditscore/`
- `email` — `GET /api/person/email`
- `email1` — `GET /api/person/email/`
- `eyecolor1` — `GET /api/person/eyecolor`
- `eyecolor` — `GET /api/person/eyecolor/`
- `gender` — `GET /api/person/gender`
- `gender1` — `GET /api/person/gender/`
- `gpa` — `GET /api/person/gpa`
- `gpa1` — `GET /api/person/gpa/`
- `haschildren1` — `GET /api/person/haschildren`
- `haschildren` — `GET /api/person/haschildren/`
- `hasdegree` — `GET /api/person/hasdegree`

## Verify

Run `bun test` inside `packages/apisguru-apis-peoplegeneratorapi.live-v0-openapi/`.
