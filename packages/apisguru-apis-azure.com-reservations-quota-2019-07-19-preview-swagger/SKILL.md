---
name: apisguru-apis-azure-com-reservations-quota-2019-07-19-prev-fea62
description: Call the Azure Reservation API (version 2019-07-19-preview, 8 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-reservations-quota-2019-07-19-preview-swagger. Use when a task mentions Azure Reservation or operations such as AutoQuotaIncreaseGetProperties, AutoQuotaIncreaseCreate, QuotaslistStatus.
---

# Azure Reservation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Reservation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-reservations-quota-2019-07-19-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-reservations-quota-2019-07-19-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (8)

- `AutoQuotaIncreaseGetProperties` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease`: For the specified subscription, gets the Auto Quota Increase enrollment status.
- `AutoQuotaIncreaseCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/autoQuotaIncrease`: For the specified subscription, sets the Auto Quota Increase enrollment properties.
- `QuotaslistStatus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits`: Gets the current quota limit and usages for all the resources by the resource provider at the…
- `QuotalistStatus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}`: Gets the current quota limit and usages for the resource provider for the specified location for…
- `QuotaRequestCreate` — `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}`: Submits a Quota Request for a resource provider at the specified location for the specific…
- `QuotaRequestUpdate` — `PATCH /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimits/{resourceName}`: Submits a Quota Request for a resource provider at the specified location for the specific…
- `QuotaRequestsListStatus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests`: For the specified location and resource Provider, gets the quota requests under the subscription…
- `QuotaRequestsGetStatus` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/resourceProviders/{providerId}/locations/{location}/serviceLimitsRequests/{id}`: Gets the Quota request status by requestId, for the specified resource provider at specified…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-reservations-quota-2019-07-19-preview-swagger/`.
