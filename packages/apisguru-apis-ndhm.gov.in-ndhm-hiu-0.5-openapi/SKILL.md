---
name: apisguru-apis-ndhm-gov-in-ndhm-hiu-0-5-openapi
description: Call the Health Repository Provider Specifications for HIU API (version 0.5, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi. Use when a task mentions Health Repository Provider Specifications for HIU or operations such as GET /v0.5/.well-known/openid-configuration, GET /v0.5/certs, POST /v0.5/consent-requests/init.
---

# Health Repository Provider Specifications for HIU

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Health Repository Provider Specifications for HIU API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dev.ndhm.gov.in/gateway`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 32 shown)

- `GET /v0.5/.well-known/openid-configuration`: Get openid configuration
- `GET /v0.5/certs`: Get certs for JWT verification
- `POST /v0.5/consent-requests/init`: Create consent request
- `POST /v0.5/consent-requests/on-init`: Response to consent request
- `POST /v0.5/consent-requests/on-status`: Result of consent request status
- `POST /v0.5/consent-requests/status`: Get consent request status
- `POST /v0.5/consents/fetch`: Get consent artefact
- `POST /v0.5/consents/hiu/notify`: Consent notification
- `POST /v0.5/consents/hiu/on-notify`: Consent notification
- `POST /v0.5/consents/on-fetch`: Result of fetch request for a consent artefact
- `POST /v0.5/health-information/cm/request`: Health information data request
- `POST /v0.5/health-information/hiu/on-request`: Health information data request
- `POST /v0.5/health-information/notify`: Notifications corresponding to events during data flow
- `POST /v0.5/health-information/transfer`: health information transfer API
- `GET /v0.5/heartbeat`: Get consent request status
- `POST /v0.5/patients/find`: Identify a patient by her consent-manager user-id
- `POST /v0.5/patients/on-find`: Identification result for a consent-manager user-id
- `POST /v0.5/sessions`: Get access token
- `POST /v0.5/subscription-requests/cm/init`: Request for subscription
- `POST /v0.5/subscription-requests/hiu/notify`: Notification for subscription grant/deny/revoke
- `POST /v0.5/subscription-requests/hiu/on-init`: callback API for the /subscription-requests/cm/init to notify a HIU on acceptance/acknowledgement…
- `POST /v0.5/subscription-requests/hiu/on-notify`: Callback API for /subscription-requests/hiu/notify to acknowledge receipt of notification.
- `POST /v0.5/subscriptions/hiu/notify`: Notification to HIU on basis of a granted subscription
- `POST /v0.5/subscriptions/hiu/on-notify`: Callback API for /subscriptions/hiu/notify to acknowledge receipt of notification.
- `POST /v0.5/users/auth/confirm`: Confirmation request sending token, otp or other authentication details from HIP/HIU for…

## Verify

Run `bun test` inside `packages/apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi/`.
