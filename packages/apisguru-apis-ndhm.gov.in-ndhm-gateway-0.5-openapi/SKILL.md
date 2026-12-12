---
name: apisguru-apis-ndhm-gov-in-ndhm-gateway-0-5-openapi
description: Call the Gateway API (version 0.5, 48 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi. Use when a task mentions Gateway or operations such as GET /v0.5/.well-known/openid-configuration, POST /v0.5/care-contexts/discover, POST /v0.5/care-contexts/on-discover.
---

# Gateway

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gateway API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dev.ndhm.gov.in/gateway`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 48 shown)

- `GET /v0.5/.well-known/openid-configuration`: Get openid configuration
- `POST /v0.5/care-contexts/discover`: Discover patient's accounts
- `POST /v0.5/care-contexts/on-discover`: Response to patient's account discovery request
- `GET /v0.5/certs`: Get certs for JWT verification
- `POST /v0.5/consent-requests/init`: Create consent request
- `POST /v0.5/consent-requests/on-init`: Response to consent request
- `POST /v0.5/consent-requests/on-status`: Result of consent request status
- `POST /v0.5/consent-requests/status`: Get consent request status
- `POST /v0.5/consents/fetch`: Get consent artefact
- `POST /v0.5/consents/hip/notify`: Consent notification
- `POST /v0.5/consents/hip/on-notify`: Consent notification
- `POST /v0.5/consents/hiu/notify`: Consent notification
- `POST /v0.5/consents/hiu/on-notify`: Consent notification
- `POST /v0.5/consents/on-fetch`: Result of fetch request for a consent artefact
- `POST /v0.5/health-information/cm/on-request`: Health information data request
- `POST /v0.5/health-information/cm/request`: Health information data request
- `POST /v0.5/health-information/hip/on-request`: Health information data request
- `POST /v0.5/health-information/hip/request`: Health information data request
- `POST /v0.5/health-information/notify`: Notifications corresponding to events during data flow
- `GET /v0.5/heartbeat`: Get consent request status
- `GET /v0.5/hi-services/{service-id}`: Get bridge service details/profile by the serviceId provided.
- `POST /v0.5/links/link/add-contexts`: API for HIP initiated care-context linking for patient
- `POST /v0.5/links/link/confirm`: Token submission by Consent Manager for link confirmation
- `POST /v0.5/links/link/init`: Link patient's care contexts
- `POST /v0.5/links/link/on-add-contexts`: callback API for HIP initiated patient linking /link/add-context

## Verify

Run `bun test` inside `packages/apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi/`.
