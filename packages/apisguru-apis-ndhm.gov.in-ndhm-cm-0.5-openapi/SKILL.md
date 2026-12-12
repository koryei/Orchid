---
name: apisguru-apis-ndhm-gov-in-ndhm-cm-0-5-openapi
description: Call the Health Data Consent Manager API (version 0.5, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi. Use when a task mentions Health Data Consent Manager or operations such as POST /v0.5/care-contexts/on-discover, POST /v0.5/consent-requests/init, POST /v0.5/consent-requests/status.
---

# Health Data Consent Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Health Data Consent Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dev.ndhm.gov.in/cm`.
4. Authentication: none declared in the OpenAPI document.

## Operations (22)

- `POST /v0.5/care-contexts/on-discover`: Response to patient's account discovery request
- `POST /v0.5/consent-requests/init`: Create consent request
- `POST /v0.5/consent-requests/status`: Get consent request status
- `POST /v0.5/consents/fetch`: Get consent artefact
- `POST /v0.5/consents/hip/on-notify`: Consent notification
- `POST /v0.5/consents/hiu/on-notify`: Consent notification
- `POST /v0.5/health-information/notify`: Notifications corresponding to events during data flow
- `POST /v0.5/health-information/on-request`: Health information data request acknowledgement from HIP
- `POST /v0.5/health-information/request`: Health information data request from HIU
- `GET /v0.5/heartbeat`: Get consent request status
- `POST /v0.5/links/link/add-contexts`: API for HIP initiated care-context linking for patient
- `POST /v0.5/links/link/on-confirm`: Token authenticated by HIP, indicating completion of linkage of care-contexts
- `POST /v0.5/links/link/on-init`: Response to patient's care context link request
- `POST /v0.5/patients/find`: Identify a patient by her consent-manager user-id
- `POST /v0.5/patients/profile/on-share`: Response to patient's share profile request
- `POST /v0.5/subscription-requests/cm/init`: Request for subscription
- `POST /v0.5/subscription-requests/hiu/on-notify`: Callback API for /subscription-requests/hiu/notify to acknowledge receipt of notification.
- `POST /v0.5/subscriptions/hiu/on-notify`: Callback API for /subscriptions/hiu/notify to acknowledge receipt of notification.
- `POST /v0.5/users/auth/confirm`: Confirmation request sending token, otp or other authentication details from HIP/HIU for…
- `POST /v0.5/users/auth/fetch-modes`: Get a patient's authentication modes relevant to specified purpose
- `POST /v0.5/users/auth/init`: Initialize authentication from HIP
- `POST /v0.5/users/auth/on-notify`: callback API from HIU/HIPs as acknowledgement of auth notification (in case of DIRECT auth)

## Verify

Run `bun test` inside `packages/apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi/`.
