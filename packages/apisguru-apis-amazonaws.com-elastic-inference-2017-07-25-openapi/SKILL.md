---
name: apisguru-apis-amazonaws-com-elastic-inference-2017-07-25-openapi
description: Call the Amazon Elastic Inference API (version 2017-07-25, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elastic-inference-2017-07-25-openapi. Use when a task mentions Amazon Elastic Inference or operations such as DescribeAcceleratorOfferings, DescribeAcceleratorTypes, DescribeAccelerators.
---

# Amazon Elastic Inference

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Elastic Inference API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elastic-inference-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elastic-inference-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.elastic-inference.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `DescribeAcceleratorOfferings` — `POST /describe-accelerator-offerings`: Describes the locations in which a given accelerator type or set of types is present in a given…
- `DescribeAcceleratorTypes` — `GET /describe-accelerator-types`: Describes the accelerator types available in a given region, as well as their characteristics…
- `DescribeAccelerators` — `POST /describe-accelerators`: Describes information over a provided set of accelerators belonging to an account.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Returns all tags of an Elastic Inference Accelerator.
- `TagResource` — `POST /tags/{resourceArn}`: Adds the specified tags to an Elastic Inference Accelerator.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes the specified tags from an Elastic Inference Accelerator.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elastic-inference-2017-07-25-openapi/`.
