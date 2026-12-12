---
name: apisguru-apis-worldtimeapi-org-20210108-openapi
description: Call the World Time API API (version 20210108, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-worldtimeapi.org-20210108-openapi. Use when a task mentions World Time API or operations such as GET /ip, GET /ip.txt, GET /ip/{ipv4}.
---

# World Time API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the World Time API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-worldtimeapi.org-20210108-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-worldtimeapi.org-20210108-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://worldtimeapi.org/api/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (12)

- `GET /ip`: request the current time based on the ip of the request. note: this is a "best guess" obtained…
- `GET /ip.txt`: request the current time based on the ip of the request. note: this is a "best guess" obtained…
- `GET /ip/{ipv4}`: request the current time based on the ip of the request. note: this is a "best guess" obtained…
- `GET /ip/{ipv4}.txt`: request the current time based on the ip of the request. note: this is a "best guess" obtained…
- `GET /timezone`: a listing of all timezones.
- `GET /timezone.txt`: a listing of all timezones.
- `GET /timezone/{area}`: a listing of all timezones available for that area.
- `GET /timezone/{area}.txt`: a listing of all timezones available for that area.
- `GET /timezone/{area}/{location}`: request the current time for a timezone.
- `GET /timezone/{area}/{location}.txt`: request the current time for a timezone.
- `GET /timezone/{area}/{location}/{region}`: request the current time for a timezone.
- `GET /timezone/{area}/{location}/{region}.txt`: request the current time for a timezone.

## Verify

Run `bun test` inside `packages/apisguru-apis-worldtimeapi.org-20210108-openapi/`.
