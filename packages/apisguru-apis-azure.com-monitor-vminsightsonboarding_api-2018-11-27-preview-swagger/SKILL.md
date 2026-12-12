---
name: apisguru-apis-azure-com-monitor-vminsightsonboarding-api-2-3eff2
description: Call the VM Insights Onboarding API (version 2018-11-27-preview, 1 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-monitor-vminsightsonboardingapi-2018-11-27-preview-swagger. Use when a task mentions VM Insights Onboarding or operations such as VMInsightsGetOnboardingStatus.
---

# VM Insights Onboarding

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VM Insights Onboarding API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-monitor-vminsightsonboarding_api-2018-11-27-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-monitor-vminsightsonboarding_api-2018-11-27-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (1)

- `VMInsightsGetOnboardingStatus` — `GET /{resourceUri}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default`: Retrieves the VM Insights onboarding status for the specified resource or resource scope.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-monitor-vminsightsonboarding_api-2018-11-27-preview-swagger/`.
