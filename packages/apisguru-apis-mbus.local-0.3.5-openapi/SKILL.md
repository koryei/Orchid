---
name: apisguru-apis-mbus-local-0-3-5-openapi
description: Call the M-Bus HTTPD API API (version 0.3.5, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mbus.local-0.3.5-openapi. Use when a task mentions M-Bus HTTPD API or operations such as mbusapi, get, getMulti.
---

# M-Bus HTTPD API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the M-Bus HTTPD API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mbus.local-0.3.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mbus.local-0.3.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mbus.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `mbusapi` — `GET /mbus/api`: Returns this API specification
- `get` — `POST /mbus/get/{device}/{baudrate}/{address}`: Gets data from the slave identified by {address}
- `getMulti` — `POST /mbus/getMulti/{device}/{baudrate}/{address}/{maxframes}`: Gets data from the slave identified by {address}, and supports multiple responses from the slave
- `hat` — `GET /mbus/hat`: Gets Raspberry Pi Hat information
- `hatOff` — `POST /mbus/hat/off`: Turns off power to the M-Bus
- `hatOn` — `POST /mbus/hat/on`: Turns on power to the M-Bus
- `scan` — `POST /mbus/scan/{device}/{baudrate}`: Scan the specified device for slaves

## Verify

Run `bun test` inside `packages/apisguru-apis-mbus.local-0.3.5-openapi/`.
