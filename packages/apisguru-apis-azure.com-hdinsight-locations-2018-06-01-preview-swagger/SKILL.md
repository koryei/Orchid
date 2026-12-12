---
name: apisguru-apis-azure-com-hdinsight-locations-2018-06-01-pre-1afe9
description: Call the HDInsightManagementClient API (version 2018-06-01-preview, 3 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger. Use when a task mentions HDInsightManagementClient or operations such as LocationsListBillingSpecs, LocationsGetCapabilities, LocationsListUsages.
---

# HDInsightManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HDInsightManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (3)

- `LocationsListBillingSpecs` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/billingSpecs`: Lists the billingSpecs for the specified subscription and location.
- `LocationsGetCapabilities` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/capabilities`: Gets the capabilities for the specified location.
- `LocationsListUsages` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}/usages`: Lists the usages for the specified location.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger/`.
