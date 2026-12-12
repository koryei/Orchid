---
name: apisguru-apis-runscope-com-1-0-0-swagger
description: Call the Runscope API API (version 1.0.0, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-runscope.com-1.0.0-swagger. Use when a task mentions Runscope API or operations such as GET /account, GET /buckets, POST /buckets.
---

# Runscope API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Runscope API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-runscope.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-runscope.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.runscope.com`.
4. Authentication: OAuth 2.0 (`runscopeauth`).

## Operations (25 of 29 shown)

- `GET /account`: Account Resource
- `GET /buckets`: Returns a list of buckets.
- `POST /buckets`: Create a new bucket
- `GET /buckets/{bucketKey}`: Returns a single bucket resource.
- `DELETE /buckets/{bucketKey}`: Delete a single bucket resource.
- `GET /buckets/{bucketKey}/environments`: Returns list of shared environments for a specified bucket.
- `POST /buckets/{bucketKey}/environments`: Create new shared environment.
- `PUT /buckets/{bucketKey}/environments/{environmentId}`: Update the details of a shared environment.
- `GET /buckets/{bucketKey}/errors`: Retrieve a list of error messages in a bucket
- `GET /buckets/{bucketKey}/messages`: Retrieve a list of messages in a bucket
- `POST /buckets/{bucketKey}/messages`: Create a message
- `DELETE /buckets/{bucketKey}/messages`: Clear a bucket (remove all messages).
- `GET /buckets/{bucketKey}/messages/{messageId}`: Retrieve the details for a single message.
- `GET /buckets/{bucketKey}/tests`: Returns a list of tests.
- `POST /buckets/{bucketKey}/tests`: Create a test.
- `GET /buckets/{bucketKey}/tests/{testId}`: Retrieve the details of a given test by ID.
- `PUT /buckets/{bucketKey}/tests/{testId}`: Modify a test's name, description, default environment and its steps. To modify other individual…
- `DELETE /buckets/{bucketKey}/tests/{testId}`: Delete a test, including all steps, schedules, test-specific environments and results.
- `GET /buckets/{bucketKey}/tests/{testId}/environments`: Return details of the test's environments (only those that belong to the specified test)
- `POST /buckets/{bucketKey}/tests/{testId}/environments`: Create new test environment.
- `PUT /buckets/{bucketKey}/tests/{testId}/environments/{environmentId}`: Update the details of a test environment.
- `GET /buckets/{bucketKey}/tests/{testId}/metrics`: Return details of the test metrics for the specified timeframe.
- `GET /buckets/{bucketKey}/tests/{testId}/steps`: List test steps for a test.
- `POST /buckets/{bucketKey}/tests/{testId}/steps`: Add new test step.
- `PUT /buckets/{bucketKey}/tests/{testId}/steps/{stepId}`: Update the details of a single test step.

## Verify

Run `bun test` inside `packages/apisguru-apis-runscope.com-1.0.0-swagger/`.
