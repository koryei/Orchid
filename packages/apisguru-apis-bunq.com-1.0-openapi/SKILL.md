---
name: apisguru-apis-bunq-com-1-0-openapi
description: Call the bunq API API (version 1.0, 429 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bunq.com-1.0-openapi. Use when a task mentions bunq API or operations such as CREATEAttachmentPublic, ListallContentforAttachmentPublic, READAttachmentPublic.
---

# bunq API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the bunq API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bunq.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bunq.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://public-api.sandbox.bunq.com/{basePath}`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 429 shown)

- `CREATEAttachmentPublic` — `POST /attachment-public`: Create a new public attachment.
- `ListallContentforAttachmentPublic` — `GET /attachment-public/{attachment-publicUUID}/content`: Get the raw content of a specific attachment.
- `READAttachmentPublic` — `GET /attachment-public/{itemId}`: Get a specific attachment's metadata through its UUID.
- `CREATEAvatar` — `POST /avatar`: Avatars are public images used to represent you or your company.
- `READAvatar` — `GET /avatar/{itemId}`: Avatars are public images used to represent you or your company.
- `ListallDevice` — `GET /device`: Get a collection of Devices.
- `ListallDeviceServer` — `GET /device-server`: Get a collection of all the DeviceServers you have created.
- `CREATEDeviceServer` — `POST /device-server`: Create a new DeviceServer providing the installation token in the header and signing the request…
- `READDeviceServer` — `GET /device-server/{itemId}`: Get one of your DeviceServers.
- `READDevice` — `GET /device/{itemId}`: Get a single Device.
- `ListallInstallation` — `GET /installation`: You must have an active session to make this call.
- `CREATEInstallation` — `POST /installation`: This is the only API call that does not require you to use the "X-Bunq-Client-Authentication" and…
- `ListallServerPublicKeyforInstallation` — `GET /installation/{installationID}/server-public-key`: Show the ServerPublicKey for this Installation.
- `READInstallation` — `GET /installation/{itemId}`: You must have an active session to make this call.
- `CREATEPaymentServiceProviderCredential` — `POST /payment-service-provider-credential`: Register a Payment Service Provider and provide credentials
- `READPaymentServiceProviderCredential` — `GET /payment-service-provider-credential/{itemId}`: Register a Payment Service Provider and provide credentials
- `ListallContentforPlaceLookupPhoto` — `GET /place-lookup/{place-lookupID}/photo/{photoID}/content`: View endpoint for place opening periods.
- `CREATESandboxUserCompany` — `POST /sandbox-user-company`: Used to create a sandbox userCompany.
- `CREATESandboxUserPerson` — `POST /sandbox-user-person`: Used to create a sandbox userPerson.
- `CREATEServerError` — `POST /server-error`: An endpoint that will always throw an error.
- `CREATESessionServer` — `POST /session-server`: Create a new session for a DeviceServer.
- `DELETESession` — `DELETE /session/{itemId}`: Deletes the current session.
- `ListallUser` — `GET /user`: Get a collection of all available users.
- `READUserCompany` — `GET /user-company/{itemId}`: Get a specific company.
- `UPDATEUserCompany` — `PUT /user-company/{itemId}`: Modify a specific company's data.

## Verify

Run `bun test` inside `packages/apisguru-apis-bunq.com-1.0-openapi/`.
