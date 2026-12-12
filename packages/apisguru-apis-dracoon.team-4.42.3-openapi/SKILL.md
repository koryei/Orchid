---
name: apisguru-apis-dracoon-team-4-42-3-openapi
description: Call the DRACOON API API (version 4.42.3, 297 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dracoon.team-4.42.3-openapi. Use when a task mentions DRACOON API or operations such as login, initiateOpenIdLogin, completeOpenIdLogin.
---

# DRACOON API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DRACOON API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dracoon.team-4.42.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-dracoon.team-4.42.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (25 of 297 shown)

- `login` — `POST /v4/auth/login`: Authenticate user (Login)
- `initiateOpenIdLogin` — `GET /v4/auth/openid/login`: Initiate OpenID Connect authentication
- `completeOpenIdLogin` — `POST /v4/auth/openid/login`: Complete OpenID Connect authentication
- `ping` — `GET /v4/auth/ping`: Ping
- `recoverUserName` — `POST /v4/auth/recover_username`: Recover username
- `requestPasswordReset` — `POST /v4/auth/reset_password`: Request password reset
- `validateResetPasswordToken` — `GET /v4/auth/reset_password/{token}`: Validate information for password reset
- `resetPassword` — `PUT /v4/auth/reset_password/{token}`: Reset password
- `requestSystemDefaultsInfo` — `GET /v4/config/info/defaults`: Request default values
- `requestGeneralSettingsInfo` — `GET /v4/config/info/general`: Request general settings
- `requestInfrastructurePropertiesInfo` — `GET /v4/config/info/infrastructure`: Request infrastructure properties
- `requestNotificationChannelsInfo` — `GET /v4/config/info/notifications/channels`: Request list of notification channels
- `requestAlgorithms` — `GET /v4/config/info/policies/algorithms`: Request algorithms
- `requestClassificationPoliciesConfigInfo` — `GET /v4/config/info/policies/classifications`: Request classification policies
- `requestGuestUsersPoliciesConfigInfo` — `GET /v4/config/info/policies/guest_users`: Request guest users policies
- `requestPasswordPoliciesConfigInfo` — `GET /v4/config/info/policies/passwords`: Request password policies
- `requestProductPackages` — `GET /v4/config/info/product_packages`: Request list of product packages
- `requestCurrentProductPackages` — `GET /v4/config/info/product_packages/current`: Request list of currently enabled product packages
- `requestS3TagsInfo` — `GET /v4/config/info/s3_tags`: Request list of configured S3 tags
- `requestSystemSettings` — `GET /v4/config/settings`: Request system settings
- `updateSystemSettings` — `PUT /v4/config/settings`: Update system settings
- `downloadAvatar` — `GET /v4/downloads/avatar/{user_id}/{uuid}`: Download avatar
- `downloadZipArchiveViaToken` — `GET /v4/downloads/zip/{token}`: Download ZIP archive
- `downloadFileViaToken` — `GET /v4/downloads/{token}`: Download file
- `downloadFileViaToken1` — `HEAD /v4/downloads/{token}`: Download file

## Verify

Run `bun test` inside `packages/apisguru-apis-dracoon.team-4.42.3-openapi/`.
