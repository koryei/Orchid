---
name: apisguru-apis-amazonaws-com-route53-recovery-cluster-2019-ad438
description: Call the Route53 Recovery Cluster API (version 2019-12-02, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-route53-recovery-cluster-2019-12-02-openapi. Use when a task mentions Route53 Recovery Cluster or operations such as GetRoutingControlState, ListRoutingControls, UpdateRoutingControlState.
---

# Route53 Recovery Cluster

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Route53 Recovery Cluster API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-route53-recovery-cluster-2019-12-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-route53-recovery-cluster-2019-12-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://route53-recovery-cluster.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (4)

- `GetRoutingControlState` — `POST /#X-Amz-Target=ToggleCustomerAPI.GetRoutingControlState`: Get the state for a routing control.
- `ListRoutingControls` — `POST /#X-Amz-Target=ToggleCustomerAPI.ListRoutingControls`: List routing control names and Amazon Resource Names (ARNs), as well as the routing control state…
- `UpdateRoutingControlState` — `POST /#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlState`: Set the state of the routing control to reroute traffic.
- `UpdateRoutingControlStates` — `POST /#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlStates`: Set multiple routing control states.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-route53-recovery-cluster-2019-12-02-openapi/`.
