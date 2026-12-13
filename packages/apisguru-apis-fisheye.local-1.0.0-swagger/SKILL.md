---
name: apisguru-apis-fisheye-local-1-0-0-swagger
description: Call the FishEye API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-fisheye.local-1.0.0-swagger. Use when a task mentions FishEye or operations such as getChangesetsForText, getChangesetDetails, findSliceData.
---

# FishEye

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the FishEye API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-fisheye.local-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-fisheye.local-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://fisheye.local/context`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `getChangesetsForText` — `GET /rest-service-fe/changeset-v1/listChangesets`: List of changesets from a repository.
- `getChangesetDetails` — `POST /rest-service-fe/commit-graph-v1/details/{repository}`: Retrieves detailed information about a set of changesets in a repository, designed to be used with…
- `findSliceData` — `GET /rest-service-fe/commit-graph-v1/slice/{repository}`: finds slice data the query
- `getAllRepositories` — `GET /rest-service-fe/repositories-v1`: List all the repositories.
- `getRepositoryInfo` — `GET /rest-service-fe/repositories-v1/{repository}`: Get the information about a repository.
- `getChangeset` — `GET /rest-service-fe/revisionData-v1/changeset/{repository}/{csid}`
- `listChangesets` — `GET /rest-service-fe/revisionData-v1/changesetList/{repository}`: Get a list of changesets on a repository.
- `listPathHistory` — `GET /rest-service-fe/revisionData-v1/pathHistory/{repository}`: Get a list of the file revisions for a specific path.
- `getPathList` — `GET /rest-service-fe/revisionData-v1/pathList/{repository}`: Get a list of information about files and directories in a path.
- `getRevisionInfo` — `GET /rest-service-fe/revisionData-v1/revisionInfo/{repository}`
- `listTagsForRevision` — `GET /rest-service-fe/revisionData-v1/revisionTags/{repository}`
- `getCrossRepositoryQuery` — `GET /rest-service-fe/search-v1/crossRepositoryQuery`: Execute a query across repositories.
- `getQuery` — `GET /rest-service-fe/search-v1/query/{repository}`: Execute a FishEye query against a specific repository.
- `getQueryAsRows` — `GET /rest-service-fe/search-v1/queryAsRows/{repository}`: Execute a FishEye query (that contains a "return" statement) against a specific repository.
- `getReviewsForChangeset` — `POST /rest-service-fe/search-v1/reviewsForChangeset/{repository}`: Retrieve a list of reviews for a changeset in a given repository.
- `getReviewsForChangesets` — `POST /rest-service-fe/search-v1/reviewsForChangesets/{repository}`: Retrieve a list of reviews for each given changeset in a given repository.

## Verify

Run `bun test` inside `packages/apisguru-apis-fisheye.local-1.0.0-swagger/`.
