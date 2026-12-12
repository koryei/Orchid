---
name: apisguru-apis-amazonaws-com-cloudhsm-2014-05-30-openapi
description: Call the Amazon CloudHSM API (version 2014-05-30, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudhsm-2014-05-30-openapi. Use when a task mentions Amazon CloudHSM or operations such as AddTagsToResource, CreateHapg, CreateHsm.
---

# Amazon CloudHSM

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudHSM API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudhsm-2014-05-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudhsm-2014-05-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudhsm.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (20)

- `AddTagsToResource` — `POST /#X-Amz-Target=CloudHsmFrontendService.AddTagsToResource`: This is documentation for AWS CloudHSM Classic .
- `CreateHapg` — `POST /#X-Amz-Target=CloudHsmFrontendService.CreateHapg`: This is documentation for AWS CloudHSM Classic .
- `CreateHsm` — `POST /#X-Amz-Target=CloudHsmFrontendService.CreateHsm`: This is documentation for AWS CloudHSM Classic .
- `CreateLunaClient` — `POST /#X-Amz-Target=CloudHsmFrontendService.CreateLunaClient`: This is documentation for AWS CloudHSM Classic .
- `DeleteHapg` — `POST /#X-Amz-Target=CloudHsmFrontendService.DeleteHapg`: This is documentation for AWS CloudHSM Classic .
- `DeleteHsm` — `POST /#X-Amz-Target=CloudHsmFrontendService.DeleteHsm`: This is documentation for AWS CloudHSM Classic .
- `DeleteLunaClient` — `POST /#X-Amz-Target=CloudHsmFrontendService.DeleteLunaClient`: This is documentation for AWS CloudHSM Classic .
- `DescribeHapg` — `POST /#X-Amz-Target=CloudHsmFrontendService.DescribeHapg`: This is documentation for AWS CloudHSM Classic .
- `DescribeHsm` — `POST /#X-Amz-Target=CloudHsmFrontendService.DescribeHsm`: This is documentation for AWS CloudHSM Classic .
- `DescribeLunaClient` — `POST /#X-Amz-Target=CloudHsmFrontendService.DescribeLunaClient`: This is documentation for AWS CloudHSM Classic .
- `GetConfig` — `POST /#X-Amz-Target=CloudHsmFrontendService.GetConfig`: This is documentation for AWS CloudHSM Classic .
- `ListAvailableZones` — `POST /#X-Amz-Target=CloudHsmFrontendService.ListAvailableZones`: This is documentation for AWS CloudHSM Classic .
- `ListHapgs` — `POST /#X-Amz-Target=CloudHsmFrontendService.ListHapgs`: This is documentation for AWS CloudHSM Classic .
- `ListHsms` — `POST /#X-Amz-Target=CloudHsmFrontendService.ListHsms`: This is documentation for AWS CloudHSM Classic .
- `ListLunaClients` — `POST /#X-Amz-Target=CloudHsmFrontendService.ListLunaClients`: This is documentation for AWS CloudHSM Classic .
- `ListTagsForResource` — `POST /#X-Amz-Target=CloudHsmFrontendService.ListTagsForResource`: This is documentation for AWS CloudHSM Classic .
- `ModifyHapg` — `POST /#X-Amz-Target=CloudHsmFrontendService.ModifyHapg`: This is documentation for AWS CloudHSM Classic .
- `ModifyHsm` — `POST /#X-Amz-Target=CloudHsmFrontendService.ModifyHsm`: This is documentation for AWS CloudHSM Classic .
- `ModifyLunaClient` — `POST /#X-Amz-Target=CloudHsmFrontendService.ModifyLunaClient`: This is documentation for AWS CloudHSM Classic .
- `RemoveTagsFromResource` — `POST /#X-Amz-Target=CloudHsmFrontendService.RemoveTagsFromResource`: This is documentation for AWS CloudHSM Classic .

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudhsm-2014-05-30-openapi/`.
