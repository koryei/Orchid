---
name: apisguru-apis-azure-com-machinelearningservices-execution-e9518
description: Call the Execution Service API (version 2019-09-30, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-machinelearningservices-execution-2019-09-30-swagger. Use when a task mentions Execution Service or operations such as RunsCancelRunWithUri, RunsStartSnapshotRun, RunsStartLocalRun.
---

# Execution Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Execution Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-machinelearningservices-execution-2019-09-30-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-machinelearningservices-execution-2019-09-30-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (4)

- `RunsCancelRunWithUri` — `POST /execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/runId/{runId}/cancel`: Cancel a run.
- `RunsStartSnapshotRun` — `POST /execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/snapshotrun`: Start a run from a snapshot on a remote compute target.
- `RunsStartLocalRun` — `POST /execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/startlocalrun`: Start a run on a local machine.
- `RunsStartRun` — `POST /execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}/startrun`: Start a run on a remote compute target.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-machinelearningservices-execution-2019-09-30-swagger/`.
