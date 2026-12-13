---
name: apisguru-apis-fungenerators-com-fake-identity-1-5-swagger
description: Call the Fake identity generation API API (version 1.5, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fungenerators.com-fake-identity-1.5-swagger. Use when a task mentions Fake identity generation API or operations such as GET /identity/company, GET /identity/company/address, GET /identity/company/name.
---

# Fake identity generation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Fake identity generation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fungenerators.com-fake-identity-1.5-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fungenerators.com-fake-identity-1.5-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.fungenerators.com`.
4. Authentication: API key (`X-Fungenerators-Api-Secret`).

## Operations (12)

- `GET /identity/company`: Generate full company identity
- `GET /identity/company/address`: Generate postal addresses
- `GET /identity/company/name`: Generate company name(s)
- `GET /identity/company/phonenumber`: Generate random company phone number(s)
- `GET /identity/person`: Generate full identity name, phone, email, address, credit card etc.
- `GET /identity/person/address`: Generate postal addresses
- `GET /identity/person/creditcard`: Generate credit card details (number, type, expiration date, name on the card etc).
- `GET /identity/person/email`: Generate random email ids
- `GET /identity/person/name`: Generate full name(s)
- `GET /identity/person/name/first`: Generate first name (in a given gender)
- `GET /identity/person/name/last`: Generate last name(s)
- `GET /identity/person/phonenumber`: Generate random phone number(s)

## Verify

Run `bun test` inside `packages/apisguru-apis-fungenerators.com-fake-identity-1.5-swagger/`.
