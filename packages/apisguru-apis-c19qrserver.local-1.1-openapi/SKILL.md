---
name: apisguru-apis-c19qrserver-local-1-1-openapi
description: Call the API for the COVID-19 Tracking QR Code Signin Server. API (version 1.1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-c19qrserver.local-1.1-openapi. Use when a task mentions API for the COVID-19 Tracking QR Code Signin Server. or operations such as POST /changePassword, POST /login, POST /logout.
---

# API for the COVID-19 Tracking QR Code Signin Server.

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the API for the COVID-19 Tracking QR Code Signin Server. API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-c19qrserver.local-1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-c19qrserver.local-1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://c19qrserver.local`.
4. Authentication: API key (`TokenHeader`).

## Operations (14)

- `POST /changePassword`: Used for changing your password
- `POST /login`: Log in to get an API token
- `POST /logout`: Log out
- `POST /requestPasswordReset`: Used for requesting a password reset code
- `POST /signin`: Create a new signin record
- `GET /signin/{signinId}`: Retrieve the information associated with a signin record
- `PUT /signin/{signinId}`: Update a signin record
- `DELETE /signin/{signinId}`: Delete a signin record
- `GET /signins`: Get signin info
- `POST /user`: Create a user
- `GET /user/{userId}`: Retrieve the information associated with a team member's user record
- `DELETE /user/{userId}`: Delete a team member's user record
- `GET /users`: Retrieve the information associated with all team members' user records
- `POST /verifyPasswordChange`: Used for resetting your password when you forgot it

## Verify

Run `bun test` inside `packages/apisguru-apis-c19qrserver.local-1.1-openapi/`.
