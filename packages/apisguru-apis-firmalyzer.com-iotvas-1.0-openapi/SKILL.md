---
name: apisguru-apis-firmalyzer-com-iotvas-1-0-openapi
description: Call the IoTVAS API API (version 1.0, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-firmalyzer.com-iotvas-1.0-openapi. Use when a task mentions IoTVAS API or operations such as detectdevice, getaccounts, getconfigissues.
---

# IoTVAS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IoTVAS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-firmalyzer.com-iotvas-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-firmalyzer.com-iotvas-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: API key (`api-key-header`).

## Operations (8)

- `detectdevice` — `POST /device/detect`: Detect iot device by service banners and mac address
- `getaccounts` — `GET /firmware/{firmware_hash}/accounts`: Get default accounts and password hashes of a firmware
- `getconfigissues` — `GET /firmware/{firmware_hash}/config-issues`: Get default OS configuration issues of a device firmware
- `getexpiredcerts` — `GET /firmware/{firmware_hash}/expired-certs`: Get expired digital certificates embedded in a device firmware
- `getprivatekeys` — `GET /firmware/{firmware_hash}/private-keys`: Get private crypto keys embedded in a device firmware
- `getrisk` — `GET /firmware/{firmware_hash}/risk`: Get iot device firmware risk analysis
- `getweakcerts` — `GET /firmware/{firmware_hash}/weak-certs`: Get certificates with weak fingerprinting algorithms that are mebedded in a device firmware
- `getweakkeys` — `GET /firmware/{firmware_hash}/weak-keys`: Get weak crypto keys with short length

## Verify

Run `bun test` inside `packages/apisguru-apis-firmalyzer.com-iotvas-1.0-openapi/`.
