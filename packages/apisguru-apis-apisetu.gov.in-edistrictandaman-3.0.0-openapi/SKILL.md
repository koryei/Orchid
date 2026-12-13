---
name: apisguru-apis-apisetu-gov-in-edistrictandaman-3-0-0-openapi
description: Call the eDistrict Andaman & Nicobar Islands, Andaman & Nicobar API (version 3.0.0, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apisetu.gov.in-edistrictandaman-3.0.0-openapi. Use when a task mentions eDistrict Andaman & Nicobar Islands, Andaman & Nicobar or operations such as brlcs, dpcer, fmcer.
---

# eDistrict Andaman & Nicobar Islands, Andaman & Nicobar

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the eDistrict Andaman & Nicobar Islands, Andaman & Nicobar API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apisetu.gov.in-edistrictandaman-3.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apisetu.gov.in-edistrictandaman-3.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apisetu.gov.in/edistrictandaman/v3`.
4. Authentication: API key (`apiKey`), API key (`clientId`).

## Operations (12)

- `brlcs` — `POST /brlcs/certificate`: Bar License
- `dpcer` — `POST /dpcer/certificate`: Dependency Certificate
- `fmcer` — `POST /fmcer/certificate`: Family Membership Certificate
- `incer` — `POST /incer/certificate`: Income Certificate
- `lccep` — `POST /lccep/certificate`: Local Candidate/ Status Certificate
- `ndcer` — `POST /ndcer/certificate`: No Dues/ Objection Certificate
- `obcer` — `POST /obcer/certificate`: OBC Certificate
- `rmcer` — `POST /rmcer/certificate`: Marriage Certificate
- `rscer` — `POST /rscer/certificate`: Residence Certificate
- `rucer` — `POST /rucer/certificate`: Regional Language(s) Certificate
- `sicrd` — `POST /sicrd/certificate`: Senior Citizen Identity Card/ Certificate
- `vlcer` — `POST /vlcer/certificate`: Valuation Certificate

## Verify

Run `bun test` inside `packages/apisguru-apis-apisetu.gov.in-edistrictandaman-3.0.0-openapi/`.
