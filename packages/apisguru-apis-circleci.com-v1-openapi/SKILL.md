---
name: apisguru-apis-circleci-com-v1-openapi
description: Call the CircleCI REST API API (version v1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-circleci.com-v1-openapi. Use when a task mentions CircleCI REST API or operations such as GET /me, GET /project/{username}/{project}, POST /project/{username}/{project}.
---

# CircleCI REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CircleCI REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-circleci.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-circleci.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://circleci.com/api/v1`.
4. Authentication: API key (`apikey`).

## Operations (22)

- `GET /me`: Provides information about the signed in user.
- `GET /project/{username}/{project}`: Build summary for each of the last 30 builds for a single git repo.
- `POST /project/{username}/{project}`: Triggers a new build, returns a summary of the build.
- `DELETE /project/{username}/{project}/build-cache`: Clears the cache for a project.
- `GET /project/{username}/{project}/checkout-key`: Lists checkout keys.
- `POST /project/{username}/{project}/checkout-key`: Creates a new checkout key.
- `GET /project/{username}/{project}/checkout-key/{fingerprint}`: Get a checkout key.
- `DELETE /project/{username}/{project}/checkout-key/{fingerprint}`: Delete a checkout key.
- `GET /project/{username}/{project}/envvar`: Lists the environment variables for :project
- `POST /project/{username}/{project}/envvar`: Creates a new environment variable
- `GET /project/{username}/{project}/envvar/{name}`: Gets the hidden value of environment variable :name
- `DELETE /project/{username}/{project}/envvar/{name}`: Deletes the environment variable named ':name'
- `POST /project/{username}/{project}/ssh-key`: Create an ssh key used to access external systems that require SSH key-based authentication
- `POST /project/{username}/{project}/tree/{branch}`: Triggers a new build, returns a summary of the build.
- `GET /project/{username}/{project}/{build_num}`: Full details for a single build.
- `GET /project/{username}/{project}/{build_num}/artifacts`: List the artifacts produced by a given build.
- `POST /project/{username}/{project}/{build_num}/cancel`: Cancels the build, returns a summary of the build.
- `POST /project/{username}/{project}/{build_num}/retry`: Retries the build, returns a summary of the new build.
- `GET /project/{username}/{project}/{build_num}/tests`: Provides test metadata for a build Note: Learn how to set up your builds to collect test…
- `GET /projects`: List of all the projects you're following on CircleCI, with build information organized by branch.
- `GET /recent-builds`: Build summary for each of the last 30 recent builds, ordered by buildnum.
- `POST /user/heroku-key`: Adds your Heroku API key to CircleCI, takes apikey as form param name.

## Verify

Run `bun test` inside `packages/apisguru-apis-circleci.com-v1-openapi/`.
