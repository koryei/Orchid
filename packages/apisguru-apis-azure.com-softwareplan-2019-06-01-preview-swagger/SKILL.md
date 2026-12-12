---
name: apisguru-apis-azure-com-softwareplan-2019-06-01-preview-swagger
description: Call the Software Plan RP API (version 2019-06-01-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-softwareplan-2019-06-01-preview-swagger. Use when a task mentions Software Plan RP or operations such as SoftwarePlanRegister, HybridUseBenefitList, HybridUseBenefitGet.
---

# Software Plan RP

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Software Plan RP API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-softwareplan-2019-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-softwareplan-2019-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `SoftwarePlanRegister` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register`: Register to Microsoft.SoftwarePlan resource provider.
- `HybridUseBenefitList` — `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits`: Get all hybrid use benefits associated with an ARM resource.
- `HybridUseBenefitGet` — `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`: Gets a given plan ID
- `HybridUseBenefitCreate` — `PUT /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`: Create a new hybrid use benefit under a given scope
- `HybridUseBenefitDelete` — `DELETE /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`: Deletes a given plan ID
- `HybridUseBenefitUpdate` — `PATCH /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`: Updates an existing hybrid use benefit
- `HybridUseBenefitRevisionList` — `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions`: Gets the version history of a hybrid use benefit
- `OperationsList` — `GET /{scope}/providers/Microsoft.SoftwarePlan/operations`: Get operations.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-softwareplan-2019-06-01-preview-swagger/`.
