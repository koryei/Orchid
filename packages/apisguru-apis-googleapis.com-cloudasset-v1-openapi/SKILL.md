---
name: apisguru-apis-googleapis-com-cloudasset-v1-openapi
description: Call the Cloud Asset API API (version v1, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudasset-v1-openapi. Use when a task mentions Cloud Asset API or operations such as cloudasset.savedQueries.get, cloudasset.savedQueries.delete, cloudasset.savedQueries.patch.
---

# Cloud Asset API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Asset API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudasset-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudasset-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudasset.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (20)

- `cloudasset.savedQueries.get` — `GET /v1/{name}`: Gets details about a saved query.
- `cloudasset.savedQueries.delete` — `DELETE /v1/{name}`: Deletes a saved query.
- `cloudasset.savedQueries.patch` — `PATCH /v1/{name}`: Updates a saved query.
- `cloudasset.assets.list` — `GET /v1/{parent}/assets`: Lists assets with time and resource types and returns paged results in response.
- `cloudasset.feeds.list` — `GET /v1/{parent}/feeds`: Lists all asset feeds in a parent project/folder/organization.
- `cloudasset.feeds.create` — `POST /v1/{parent}/feeds`: Creates a feed in a parent project/folder/organization to listen to its asset updates.
- `cloudasset.savedQueries.list` — `GET /v1/{parent}/savedQueries`: Lists all saved queries in a parent project/folder/organization.
- `cloudasset.savedQueries.create` — `POST /v1/{parent}/savedQueries`: Creates a saved query in a parent project/folder/organization.
- `cloudasset.batchGetAssetsHistory` — `GET /v1/{parent}:batchGetAssetsHistory`: Batch gets the update history of assets that overlap a time window.
- `cloudasset.exportAssets` — `POST /v1/{parent}:exportAssets`: Exports assets with time and resource types to a given Cloud Storage location/BigQuery table.
- `cloudasset.queryAssets` — `POST /v1/{parent}:queryAssets`: Issue a job that queries assets using a SQL statement compatible with BigQuery…
- `cloudasset.analyzeMove` — `GET /v1/{resource}:analyzeMove`: Analyze moving a resource to a specified destination without kicking off the actual move.
- `cloudasset.effectiveIamPolicies.batchGet` — `GET /v1/{scope}/effectiveIamPolicies:batchGet`: Gets effective IAM policies for a batch of resources.
- `cloudasset.analyzeIamPolicy` — `GET /v1/{scope}:analyzeIamPolicy`: Analyzes IAM policies to answer which identities have what accesses on which resources.
- `cloudasset.analyzeIamPolicyLongrunning` — `POST /v1/{scope}:analyzeIamPolicyLongrunning`: Analyzes IAM policies asynchronously to answer which identities have what accesses on which…
- `cloudasset.analyzeOrgPolicies` — `GET /v1/{scope}:analyzeOrgPolicies`: Analyzes organization policies under a scope.
- `cloudasset.analyzeOrgPolicyGovernedAssets` — `GET /v1/{scope}:analyzeOrgPolicyGovernedAssets`: Analyzes organization policies governed assets (Google Cloud resources or policies) under a scope.
- `cloudasset.analyzeOrgPolicyGovernedContainers` — `GET /v1/{scope}:analyzeOrgPolicyGovernedContainers`: Analyzes organization policies governed containers (projects, folders or organization) under a…
- `cloudasset.searchAllIamPolicies` — `GET /v1/{scope}:searchAllIamPolicies`: Searches all IAM policies within the specified scope, such as a project, folder, or organization.
- `cloudasset.searchAllResources` — `GET /v1/{scope}:searchAllResources`: Searches all Google Cloud resources within the specified scope, such as a project, folder, or…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudasset-v1-openapi/`.
