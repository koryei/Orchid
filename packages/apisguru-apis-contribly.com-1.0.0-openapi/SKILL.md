---
name: apisguru-apis-contribly-com-1-0-0-openapi
description: Call the Contribly API (version 1.0.0, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-contribly.com-1.0.0-openapi. Use when a task mentions Contribly or operations such as GET /artifact-formats, GET /assignments, POST /assignments.
---

# Contribly

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Contribly API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-contribly.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-contribly.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.contribly.com/1`.
4. Authentication: OAuth 2.0 (`oauth`).

## Operations (25 of 44 shown)

- `GET /artifact-formats`: Artifact formats
- `GET /assignments`: List assignments
- `POST /assignments`: Create a new assignment
- `GET /assignments/{id}`: Get a single assigment by id
- `DELETE /assignments/{id}`: Delete this assignment and all of it's contributions
- `GET /change-log`: Recent changes
- `GET /contribution-refinement-types`: List valid contribution refinement types
- `GET /contribution-refinements`: List contribution refinement options
- `GET /contributions`: List contributions
- `POST /contributions`: Create a new contribution
- `GET /contributions/{id}`: Get a single contribution by id
- `DELETE /contributions/{id}`: Delete this contribution
- `POST /contributions/{id}/flag`: Raise a flag against this contribution
- `POST /contributions/{id}/like`: Allows a user to mark a contribution as liked
- `GET /contributions/{id}/likes`: List users who have liked this contributions
- `POST /contributions/{id}/moderate`: Perform a moderation action on this contribution
- `GET /credentials`: List the credentials associated with the authenticated user.
- `GET /event-types`: Event types
- `POST /export`: Export contributions.
- `POST /export-summary`: Export contributions preflight summary.
- `GET /exports/{id}`: Get a single export job; poll to follow export progress.
- `GET /form-responses`: List form responses
- `POST /form-responses`: Submit a response to a form
- `GET /form-responses/{id}`: Get a single form response by id
- `GET /forms`: List forms

## Verify

Run `bun test` inside `packages/apisguru-apis-contribly.com-1.0.0-openapi/`.
