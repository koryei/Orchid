---
name: apisguru-apis-amazonaws-com-sagemaker-edge-2020-09-23-openapi
description: Call the Amazon Sagemaker Edge Manager API (version 2020-09-23, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sagemaker-edge-2020-09-23-openapi. Use when a task mentions Amazon Sagemaker Edge Manager or operations such as GetDeployments, GetDeviceRegistration, SendHeartbeat.
---

# Amazon Sagemaker Edge Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Sagemaker Edge Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sagemaker-edge-2020-09-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sagemaker-edge-2020-09-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://edge.sagemaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (3)

- `GetDeployments` — `POST /GetDeployments`: Use to get the active deployments from a device.
- `GetDeviceRegistration` — `POST /GetDeviceRegistration`: Use to check if a device is registered with SageMaker Edge Manager.
- `SendHeartbeat` — `POST /SendHeartbeat`: Use to get the current status of devices registered on SageMaker Edge Manager.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sagemaker-edge-2020-09-23-openapi/`.
