---
name: apisguru-apis-crucible-local-1-0-0-swagger
description: Call the Crucible API (version 1.0.0, 79 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-crucible.local-1.0.0-swagger. Use when a task mentions Crucible or operations such as login, loginPost, getAllProjects.
---

# Crucible

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Crucible API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-crucible.local-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-crucible.local-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://crucible.local/context`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 79 shown)

- `login` — `GET /rest-service/auth-v1/login`: Get the user authentication token.
- `loginPost` — `POST /rest-service/auth-v1/login`: Get the user authentication token.
- `getAllProjects` — `GET /rest-service/projects-v1`: Get the list of projects that the authenticated user is entitled to access.
- `getProject` — `GET /rest-service/projects-v1/{key}`: Returns a project description.
- `getAllRepositories` — `GET /rest-service/repositories-v1`: Returns a list of all repositories.
- `browse` — `GET /rest-service/repositories-v1/browse/{repository}/{path}`: Lists the contents of the specified directory.
- `change` — `GET /rest-service/repositories-v1/change/{repository}/{revision}`: Represents a particular changeset.
- `changes` — `GET /rest-service/repositories-v1/changes/{repository}/{path}`: Represents a sorted list of changesets, newest first.
- `getContents` — `GET /rest-service/repositories-v1/content/{repository}/{revision}/{path}`: Returns the raw content of the specified file revision as a binary stream.
- `history` — `GET /rest-service/repositories-v1/history/{repository}/{revision}/{path}`: Represents the history of a versioned entity.
- `getRepositoryDetails` — `GET /rest-service/repositories-v1/{repository}`
- `getSvnRepositoryDetails` — `GET /rest-service/repositories-v1/{repository}/svn`: For backward compatibility we provide this method, but repositories should be referred to just by…
- `details` — `GET /rest-service/repositories-v1/{repository}/{revision}/{path}`
- `getAllReviews` — `GET /rest-service/reviews-v1`
- `createReview` — `POST /rest-service/reviews-v1`
- `getAllDetailedReviews` — `GET /rest-service/reviews-v1/details`: Retrieves all reviews that are in one of the the specified states.
- `getCustomFilterReviews` — `GET /rest-service/reviews-v1/filter`: To ignore a property, omit it from the query string.
- `postCustomFilterReviews` — `POST /rest-service/reviews-v1/filter`: This method should no longer be used, as it uses a POST for a read-only retrieval operation and is…
- `getDetailedCustomFilterReviews` — `GET /rest-service/reviews-v1/filter/details`: To ignore a property, omit it from the query string.
- `postDetailedCustomFilterReviews` — `POST /rest-service/reviews-v1/filter/details`: This method should no longer be used, as it uses a POST for a read-only retrieval operation and is…
- `getFilteredReviewsForUser` — `GET /rest-service/reviews-v1/filter/{filter}`: Get all the reviews which match the given filter, for the current user.
- `getDetailedFilteredReviewsForUser` — `GET /rest-service/reviews-v1/filter/{filter}/details`: Gets a list of all the reviews that match the specified filter criteria.
- `getMetrics` — `GET /rest-service/reviews-v1/metrics/{version}`: Get comment metrics metadata for the specified metrics version.
- `getReviewsForPath` — `GET /rest-service/reviews-v1/search/{repository}`: Return a list of Reviews which include a particular file.
- `getReviewsDetailsForPath` — `GET /rest-service/reviews-v1/search/{repository}/details`: Return a list of Reviews which include a particular file.

## Verify

Run `bun test` inside `packages/apisguru-apis-crucible.local-1.0.0-swagger/`.
