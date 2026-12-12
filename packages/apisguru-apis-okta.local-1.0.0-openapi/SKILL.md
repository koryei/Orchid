---
name: apisguru-apis-okta-local-1-0-0-openapi
description: Call the Users (Okta API) API (version 1.0.0, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-okta.local-1.0.0-openapi. Use when a task mentions Users (Okta API) or operations such as findUser, createUserInGroup, getCurrentUser.
---

# Users (Okta API)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Users (Okta API) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-okta.local-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-okta.local-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://okta.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (19)

- `findUser` — `GET /api/v1/users`: Find User
- `createUserInGroup` — `POST /api/v1/users`: Create User in Group
- `getCurrentUser` — `GET /api/v1/users/me`: Get Current User
- `getUser` — `GET /api/v1/users/{userId}`: Get User
- `setRecoveryCredential` — `PUT /api/v1/users/{userId}`: Set Recovery Credential
- `getAssignedAppLinks` — `GET /api/v1/users/{userId}/appLinks`: Get Assigned App Links
- `changePassword` — `POST /api/v1/users/{userId}/credentials/change_password`: Change Password
- `changeRecoveryQuestion` — `POST /api/v1/users/{userId}/credentials/change_recovery_question`: Change Recovery Question
- `forgotPassword(oneTimeCode)` — `POST /api/v1/users/{userId}/credentials/forgot_password`: Forgot Password (One Time Code)
- `getGroupsForUser` — `GET /api/v1/users/{userId}/groups`: Get Groups for User
- `activateUser` — `POST /api/v1/users/{userId}/lifecycle/activate`: Activate User
- `deactivateUser` — `POST /api/v1/users/{userId}/lifecycle/deactivate`: Deactivate User
- `setTempPassword` — `POST /api/v1/users/{userId}/lifecycle/expire_password`: Set Temp Password
- `resetFactors` — `POST /api/v1/users/{userId}/lifecycle/reset_factors`: Reset Factors
- `resetPassword` — `POST /api/v1/users/{userId}/lifecycle/reset_password`: Reset Password
- `suspendUser` — `POST /api/v1/users/{userId}/lifecycle/suspend`: Suspend User
- `unlockUser` — `POST /api/v1/users/{userId}/lifecycle/unlock`: Unlock User
- `unsuspendUser` — `POST /api/v1/users/{userId}/lifecycle/unsuspend`: Unsuspend User
- `clearUserSessions` — `DELETE /api/v1/users/{userId}/sessions`: Clear User Sessions

## Verify

Run `bun test` inside `packages/apisguru-apis-okta.local-1.0.0-openapi/`.
