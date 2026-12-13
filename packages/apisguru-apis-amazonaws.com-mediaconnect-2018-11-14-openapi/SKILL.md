---
name: apisguru-apis-amazonaws-com-mediaconnect-2018-11-14-openapi
description: Call the AWS MediaConnect API (version 2018-11-14, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediaconnect-2018-11-14-openapi. Use when a task mentions AWS MediaConnect or operations such as AddBridgeOutputs, AddBridgeSources, AddFlowMediaStreams.
---

# AWS MediaConnect

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS MediaConnect API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediaconnect-2018-11-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediaconnect-2018-11-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mediaconnect.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 50 shown)

- `AddBridgeOutputs` — `POST /v1/bridges/{bridgeArn}/outputs`: Adds outputs to an existing bridge.
- `AddBridgeSources` — `POST /v1/bridges/{bridgeArn}/sources`: Adds sources to an existing bridge.
- `AddFlowMediaStreams` — `POST /v1/flows/{flowArn}/mediaStreams`: Adds media streams to an existing flow.
- `AddFlowOutputs` — `POST /v1/flows/{flowArn}/outputs`: Adds outputs to an existing flow.
- `AddFlowSources` — `POST /v1/flows/{flowArn}/source`: Adds Sources to flow
- `AddFlowVpcInterfaces` — `POST /v1/flows/{flowArn}/vpcInterfaces`: Adds VPC interfaces to flow
- `ListBridges` — `GET /v1/bridges`: Displays a list of bridges that are associated with this account and an optionally specified Arn.
- `CreateBridge` — `POST /v1/bridges`: Creates a new bridge.
- `ListFlows` — `GET /v1/flows`: Displays a list of flows that are associated with this account.
- `CreateFlow` — `POST /v1/flows`: Creates a new flow.
- `ListGateways` — `GET /v1/gateways`: Displays a list of gateways that are associated with this account.
- `CreateGateway` — `POST /v1/gateways`: Creates a new gateway.
- `DescribeBridge` — `GET /v1/bridges/{bridgeArn}`: Displays the details of a bridge.
- `UpdateBridge` — `PUT /v1/bridges/{bridgeArn}`: Updates the bridge
- `DeleteBridge` — `DELETE /v1/bridges/{bridgeArn}`: Deletes a bridge.
- `DescribeFlow` — `GET /v1/flows/{flowArn}`: Displays the details of a flow.
- `UpdateFlow` — `PUT /v1/flows/{flowArn}`: Updates flow
- `DeleteFlow` — `DELETE /v1/flows/{flowArn}`: Deletes a flow.
- `DescribeGateway` — `GET /v1/gateways/{gatewayArn}`: Displays the details of a gateway.
- `DeleteGateway` — `DELETE /v1/gateways/{gatewayArn}`: Deletes a gateway.
- `DescribeGatewayInstance` — `GET /v1/gateway-instances/{gatewayInstanceArn}`: Displays the details of an instance.
- `UpdateGatewayInstance` — `PUT /v1/gateway-instances/{gatewayInstanceArn}`: Updates the configuration of an existing Gateway Instance.
- `DeregisterGatewayInstance` — `DELETE /v1/gateway-instances/{gatewayInstanceArn}`: Deregisters an instance.
- `DescribeOffering` — `GET /v1/offerings/{offeringArn}`: Displays the details of an offering.
- `PurchaseOffering` — `POST /v1/offerings/{offeringArn}`: Submits a request to purchase an offering.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediaconnect-2018-11-14-openapi/`.
