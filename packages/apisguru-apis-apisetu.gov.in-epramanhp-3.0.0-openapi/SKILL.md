---
name: apisguru-apis-apisetu-gov-in-epramanhp-3-0-0-openapi
description: Call the Himachal Pradesh Department of Revenue, Himachal Pradesh API (version 3.0.0, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-epramanhp-3.0.0-openapi. Use when a task mentions Himachal Pradesh Department of Revenue, Himachal Pradesh or operations such as agcer, bacer, bhcer.
---

# Himachal Pradesh Department of Revenue, Himachal Pradesh

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Himachal Pradesh Department of Revenue, Himachal Pradesh API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-epramanhp-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-epramanhp-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/epramanhp/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (14)

- `agcer` — `POST /agcer/certificate`: Agriculture/ Agriculturist Certificate
- `bacer` — `POST /bacer/certificate`: Backward Area Certificate
- `bhcer` — `POST /bhcer/certificate`: Bonafide Certificate
- `chcer` — `POST /chcer/certificate`: Character Certificate
- `dccer` — `POST /dccer/certificate`: Dogra Class Certificate
- `ffcer` — `POST /ffcer/certificate`: Freedom Fighter Certificate
- `incer` — `POST /incer/certificate`: Income Certificate
- `lhcer` — `POST /lhcer/certificate`: Legal Heir Certificate
- `mncer` — `POST /mncer/certificate`: Minority Certificate
- `obcer` — `POST /obcer/certificate`: OBC Certificate
- `psprt` — `POST /psprt/certificate`: Passport/ Passport Verification
- `racer` — `POST /racer/certificate`: Rural Area Certificate
- `rmcer` — `POST /rmcer/certificate`: Marriage Certificate
- `shcer` — `POST /shcer/certificate`: SC/ST Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-epramanhp-3.0.0-openapi/`.
