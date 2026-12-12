---
name: apisguru-apis-googleapis-com-mybusinessverifications-v1-openapi
description: Call the My Business Verifications API API (version v1, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessverifications-v1-openapi. Use when a task mentions My Business Verifications API or operations such as mybusinessverifications.locations.fetchVerificationOptions, mybusinessverifications.locations.getVoiceOfMerchantState, mybusinessverifications.locations.verifications.complete.
---

# My Business Verifications API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Verifications API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessverifications-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessverifications-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessverifications.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `mybusinessverifications.locations.fetchVerificationOptions` — `POST /v1/{location}:fetchVerificationOptions`: Reports all eligible verification options for a location in a specific language.
- `mybusinessverifications.locations.getVoiceOfMerchantState` — `GET /v1/{name}/VoiceOfMerchantState`: Gets the VoiceOfMerchant state.
- `mybusinessverifications.locations.verifications.complete` — `POST /v1/{name}:complete`: Completes a PENDING verification.
- `mybusinessverifications.locations.verify` — `POST /v1/{name}:verify`: Starts the verification process for a location.
- `mybusinessverifications.locations.verifications.list` — `GET /v1/{parent}/verifications`: List verifications of a location, ordered by create time.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessverifications-v1-openapi/`.
