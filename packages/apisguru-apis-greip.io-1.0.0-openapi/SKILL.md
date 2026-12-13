---
name: apisguru-apis-greip-io-1-0-0-openapi
description: Call the Greip API API (version 1.0.0, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-greip.io-1.0.0-openapi. Use when a task mentions Greip API or operations such as GET /ASNLookup, GET /BINLookup, GET /BulkLookup.
---

# Greip API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Greip API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-greip.io-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-greip.io-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://gregeoip.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (9)

- `GET /ASNLookup`: ASNLookup endpoint: This method helps you lookup any AS Number.
- `GET /BINLookup`: This method helps you validate any BIN/IIN number and retrieve the full details related to the…
- `GET /BulkLookup`: BulkLookup endpoint: Returns the geolocation data of multiple IP Addresses.
- `GET /Country`: Country endpoint: Returns the information of a specific country by passing the countrCode.
- `GET /GeoIP`: Returns the geolocation data of the visitor.
- `GET /IPLookup`: Returns the geolocation data of a specific IP Address.
- `GET /badWords`: badWords endpoint: Detects whether user inputs contain profanity or not.
- `GET /validateEmail`: This method can be used as an extra-layer of your system for validating email addresses.
- `GET /validatePhone`: This method can be used as an extra-layer of your system for validating phone numbers.

## Verify

Run `bun test` inside `packages/apisguru-apis-greip.io-1.0.0-openapi/`.
