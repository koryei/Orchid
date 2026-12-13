---
name: apisguru-apis-amazonaws-com-iotsecuretunneling-2018-10-05-c31c6
description: Call the AWS IoT Secure Tunneling API (version 2018-10-05, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotsecuretunneling-2018-10-05-openapi. Use when a task mentions AWS IoT Secure Tunneling or operations such as CloseTunnel, DescribeTunnel, ListTagsForResource.
---

# AWS IoT Secure Tunneling

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Secure Tunneling API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotsecuretunneling-2018-10-05-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotsecuretunneling-2018-10-05-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.tunneling.iot.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (8)

- `CloseTunnel` — `POST /#X-Amz-Target=IoTSecuredTunneling.CloseTunnel`: Closes a tunnel identified by the unique tunnel id.
- `DescribeTunnel` — `POST /#X-Amz-Target=IoTSecuredTunneling.DescribeTunnel`: Gets information about a tunnel identified by the unique tunnel id.
- `ListTagsForResource` — `POST /#X-Amz-Target=IoTSecuredTunneling.ListTagsForResource`: Lists the tags for the specified resource.
- `ListTunnels` — `POST /#X-Amz-Target=IoTSecuredTunneling.ListTunnels`: List all tunnels for an Amazon Web Services account.
- `OpenTunnel` — `POST /#X-Amz-Target=IoTSecuredTunneling.OpenTunnel`: Creates a new tunnel, and returns two client access tokens for clients to use to connect to the…
- `RotateTunnelAccessToken` — `POST /#X-Amz-Target=IoTSecuredTunneling.RotateTunnelAccessToken`: Revokes the current client access token (CAT) and returns new CAT for clients to use when…
- `TagResource` — `POST /#X-Amz-Target=IoTSecuredTunneling.TagResource`: A resource tag.
- `UntagResource` — `POST /#X-Amz-Target=IoTSecuredTunneling.UntagResource`: Removes a tag from a resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotsecuretunneling-2018-10-05-openapi/`.
