---
name: apisguru-apis-iqualify-com-v1-openapi
description: Call the iQualify Management API API (version v1, 84 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-iqualify.com-v1-openapi. Use when a task mentions iQualify Management API or operations such as GET /, GET /course-mappings, GET /course-mappings/externalcourse/{externalCourseId}.
---

# iQualify Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the iQualify Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-iqualify.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-iqualify.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.iqualify.com/v1`.
4. Authentication: API key (`Authorization`).

## Operations (25 of 84 shown)

- `GET /`: List supported endpoints URLs
- `GET /course-mappings`: Find course mappings
- `GET /course-mappings/externalcourse/{externalCourseId}`: Find course mappings by externalCourseId
- `GET /course-mappings/{offeringId}`: Find course mappings by offeringId
- `PUT /course-mappings/{offeringId}/{externalCourseId}`: Add course mapping
- `DELETE /course-mappings/{offeringId}/{externalCourseId}`: Remove course mapping
- `GET /courses`: Find courses
- `GET /courses/{contentId}`: Find course by contentId
- `GET /courses/{contentId}/activations`: Find activations for a contentId
- `PUT /courses/{contentId}/metadata/category`: Update course category
- `PUT /courses/{contentId}/metadata/level`: Update course level
- `PUT /courses/{contentId}/metadata/tags`: Update course tags
- `PUT /courses/{contentId}/metadata/topic`: Update course topic
- `GET /courses/{contentId}/permissions`: Find users who have access to the contentId provided
- `POST /courses/{rootContentId}/permissions/{userEmail}`: Update course access
- `GET /offerings`: Find current, past and future offerings
- `POST /offerings`: Create offering
- `GET /offerings/current`: Find active offerings
- `GET /offerings/future`: Find scheduled offerings
- `GET /offerings/info/{textPattern}`: Find offerings where info field matches the specified textPattern
- `GET /offerings/past`: Find past offerings
- `GET /offerings/summary`: Offerings summary
- `GET /offerings/{offeringId}`: Find offering by ID
- `PATCH /offerings/{offeringId}`: Update offering
- `GET /offerings/{offeringId}/activities/openresponse`: Find offering's activities

## Verify

Run `bun test` inside `packages/apisguru-apis-iqualify.com-v1-openapi/`.
