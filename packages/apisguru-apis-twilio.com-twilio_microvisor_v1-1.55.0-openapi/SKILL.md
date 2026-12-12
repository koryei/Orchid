---
name: apisguru-apis-twilio-com-twilio-microvisor-v1-1-55-0-openapi
description: Call the Twilio - Microvisor API (version 1.55.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliomicrovisorv1-1.55.0-openapi. Use when a task mentions Twilio - Microvisor or operations such as ListApp, FetchAppManifest, FetchApp.
---

# Twilio - Microvisor

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Microvisor API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_microvisor_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_microvisor_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://microvisor.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 27 shown)

- `ListApp` — `GET /v1/Apps`: Retrieve a list of all Apps for an Account.
- `FetchAppManifest` — `GET /v1/Apps/{AppSid}/Manifest`: Retrieve the Manifest for an App.
- `FetchApp` — `GET /v1/Apps/{Sid}`: Fetch a specific App.
- `DeleteApp` — `DELETE /v1/Apps/{Sid}`: Delete a specific App.
- `ListAccountConfig` — `GET /v1/Configs`: Retrieve a list of all Configs for an Account.
- `CreateAccountConfig` — `POST /v1/Configs`: Create a config for an Account.
- `FetchAccountConfig` — `GET /v1/Configs/{Key}`: Retrieve a Config for an Account.
- `UpdateAccountConfig` — `POST /v1/Configs/{Key}`: Update a config for an Account.
- `DeleteAccountConfig` — `DELETE /v1/Configs/{Key}`: Delete a config for an Account.
- `ListDevice` — `GET /v1/Devices`: Retrieve a list of all Devices registered with the Account.
- `ListDeviceConfig` — `GET /v1/Devices/{DeviceSid}/Configs`: Retrieve a list of all Configs for a Device.
- `CreateDeviceConfig` — `POST /v1/Devices/{DeviceSid}/Configs`: Create a config for a Microvisor Device.
- `FetchDeviceConfig` — `GET /v1/Devices/{DeviceSid}/Configs/{Key}`: Retrieve a Config for a Device.
- `UpdateDeviceConfig` — `POST /v1/Devices/{DeviceSid}/Configs/{Key}`: Update a config for a Microvisor Device.
- `DeleteDeviceConfig` — `DELETE /v1/Devices/{DeviceSid}/Configs/{Key}`: Delete a config for a Microvisor Device.
- `ListDeviceSecret` — `GET /v1/Devices/{DeviceSid}/Secrets`: Retrieve a list of all Secrets for a Device.
- `CreateDeviceSecret` — `POST /v1/Devices/{DeviceSid}/Secrets`: Create a secret for a Microvisor Device.
- `FetchDeviceSecret` — `GET /v1/Devices/{DeviceSid}/Secrets/{Key}`: Retrieve a Secret for a Device.
- `UpdateDeviceSecret` — `POST /v1/Devices/{DeviceSid}/Secrets/{Key}`: Update a secret for a Microvisor Device.
- `DeleteDeviceSecret` — `DELETE /v1/Devices/{DeviceSid}/Secrets/{Key}`: Delete a secret for a Microvisor Device.
- `FetchDevice` — `GET /v1/Devices/{Sid}`: Fetch a specific Device.
- `UpdateDevice` — `POST /v1/Devices/{Sid}`: Update a specific Device.
- `ListAccountSecret` — `GET /v1/Secrets`: Retrieve a list of all Secrets for an Account.
- `CreateAccountSecret` — `POST /v1/Secrets`: Create a secret for an Account.
- `FetchAccountSecret` — `GET /v1/Secrets/{Key}`: Retrieve a Secret for an Account.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_microvisor_v1-1.55.0-openapi/`.
