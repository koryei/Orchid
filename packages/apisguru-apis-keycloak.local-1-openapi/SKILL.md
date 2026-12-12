---
name: apisguru-apis-keycloak-local-1-openapi
description: Call the Keycloak Admin REST API API (version 1, 281 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-keycloak.local-1-openapi. Use when a task mentions Keycloak Admin REST API or operations such as GET /, POST /, GET /{id}/name.
---

# Keycloak Admin REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Keycloak Admin REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-keycloak.local-1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-keycloak.local-1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://keycloak.local`.
4. Authentication: HTTP Bearer (`accesstoken`).

## Operations (25 of 281 shown)

- `GET /`: Get themes, social providers, auth providers, and event listeners available on this server
- `POST /`: Import a realm Imports a realm from a full representation of that realm.
- `GET /{id}/name`: Need this for admin console to display simple name of provider when displaying client detail…
- `GET /{realm}`: Get the top-level representation of the realm It will not include nested information like User and…
- `PUT /{realm}`: Update the top-level information of the realm Any user, roles or client information in the…
- `DELETE /{realm}`: Delete the realm
- `GET /{realm}/admin-events`: Get admin events Returns all admin events, or filters events based on URL query parameters listed…
- `DELETE /{realm}/admin-events`: Delete all admin events
- `DELETE /{realm}/attack-detection/brute-force/users`: Clear any user login failures for all users This can release temporary disabled users
- `GET /{realm}/attack-detection/brute-force/users/{userId}`: Get status of a username in brute force detection
- `DELETE /{realm}/attack-detection/brute-force/users/{userId}`: Clear any user login failures for the user This can release temporary disabled user
- `GET /{realm}/authentication/authenticator-providers`: Get authenticator providers Returns a list of authenticator providers.
- `GET /{realm}/authentication/client-authenticator-providers`: Get client authenticator providers Returns a list of client authenticator providers.
- `GET /{realm}/authentication/config-description/{providerId}`: Get authenticator provider’s configuration description
- `GET /{realm}/authentication/config/{id}`: Get authenticator configuration
- `PUT /{realm}/authentication/config/{id}`: Update authenticator configuration
- `DELETE /{realm}/authentication/config/{id}`: Delete authenticator configuration
- `POST /{realm}/authentication/executions`: Add new authentication execution
- `GET /{realm}/authentication/executions/{executionId}`: Get Single Execution
- `DELETE /{realm}/authentication/executions/{executionId}`: Delete execution
- `POST /{realm}/authentication/executions/{executionId}/config`: Update execution with new configuration
- `POST /{realm}/authentication/executions/{executionId}/lower-priority`: Lower execution’s priority
- `POST /{realm}/authentication/executions/{executionId}/raise-priority`: Raise execution’s priority
- `GET /{realm}/authentication/flows`: Get authentication flows Returns a list of authentication flows.
- `POST /{realm}/authentication/flows`: Create a new authentication flow

## Verify

Run `bun test` inside `packages/apisguru-apis-keycloak.local-1-openapi/`.
