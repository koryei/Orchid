---
name: apisguru-apis-ndhm-gov-in-ndhm-hip-0-5-openapi
description: Call the Health Repository Provider Specifications for HIP API (version 0.5, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ndhm.gov.in-ndhm-hip-0.5-openapi. Use when a task mentions Health Repository Provider Specifications for HIP or operations such as GET /v0.5/.well-known/openid-configuration, POST /v0.5/care-contexts/discover, POST /v0.5/care-contexts/on-discover.
---

# Health Repository Provider Specifications for HIP

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Health Repository Provider Specifications for HIP API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ndhm.gov.in-ndhm-hip-0.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ndhm.gov.in-ndhm-hip-0.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dev.ndhm.gov.in/gateway`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 30 shown)

- `GET /v0.5/.well-known/openid-configuration`: Get openid configuration
- `POST /v0.5/care-contexts/discover`: Discover patient's accounts
- `POST /v0.5/care-contexts/on-discover`: Response to patient's account discovery request
- `GET /v0.5/certs`: Get certs for JWT verification
- `POST /v0.5/consents/hip/notify`: Consent notification
- `POST /v0.5/consents/hip/on-notify`: Consent notification
- `POST /v0.5/health-information/hip/on-request`: Health information data request
- `POST /v0.5/health-information/hip/request`: Health information data request
- `POST /v0.5/health-information/notify`: Notifications corresponding to events during data flow
- `POST /v0.5/health-information/transfer`: health information transfer API
- `GET /v0.5/heartbeat`: Get consent request status
- `POST /v0.5/links/link/add-contexts`: API for HIP initiated care-context linking for patient
- `POST /v0.5/links/link/confirm`: Token submission by Consent Manager for link confirmation
- `POST /v0.5/links/link/init`: Link patient's care contexts
- `POST /v0.5/links/link/on-add-contexts`: callback API for HIP initiated patient linking /link/add-context
- `POST /v0.5/links/link/on-confirm`: Token authenticated by HIP, indicating completion of linkage of care-contexts
- `POST /v0.5/links/link/on-init`: Response to patient's care context link request
- `POST /v0.5/patients/profile/on-share`: Response to patient's share profile request
- `POST /v0.5/patients/profile/share`: Share patient profile details
- `POST /v0.5/patients/sms/notify`: API for HIP to send SMS notifications to patients
- `POST /v0.5/patients/sms/on-notify`: Acknowledgment response for SMS notification sent to patient by HIP
- `POST /v0.5/sessions`: Get access token
- `POST /v0.5/users/auth/confirm`: Confirmation request sending token, otp or other authentication details from HIP/HIU for…
- `POST /v0.5/users/auth/fetch-modes`: Get a patient's authentication modes relevant to specified purpose
- `POST /v0.5/users/auth/init`: Initialize authentication from HIP

## Verify

Run `bun test` inside `packages/apisguru-apis-ndhm.gov.in-ndhm-hip-0.5-openapi/`.
