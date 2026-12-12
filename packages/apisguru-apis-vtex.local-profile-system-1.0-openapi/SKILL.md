---
name: apisguru-apis-vtex-local-profile-system-1-0-openapi
description: Call the Profile System API (version 1.0, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vtex.local-profile-system-1.0-openapi. Use when a task mentions Profile System or operations such as CreateClientProfile, CreateOrUpdateProfileSchema, GetProfile.
---

# Profile System

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Profile System API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vtex.local-profile-system-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vtex.local-profile-system-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vtex.local`.
4. Authentication: API key (`appKey`), API key (`appToken`).

## Operations (25 of 27 shown)

- `CreateClientProfile` — `POST /api/storage/profile-system/profiles`: Create client profile
- `CreateOrUpdateProfileSchema` — `PUT /api/storage/profile-system/profiles/schema`: Create or update profile schema
- `GetProfile` — `GET /api/storage/profile-system/profiles/{profileId}`: Get profile
- `DeleteClientProfile` — `DELETE /api/storage/profile-system/profiles/{profileId}`: Delete client profile
- `UpdateClientProfile` — `PATCH /api/storage/profile-system/profiles/{profileId}`: Updates client profile
- `GetClientAddresses` — `GET /api/storage/profile-system/profiles/{profileId}/addresses`: Get client addresses
- `CreateClientAddress` — `POST /api/storage/profile-system/profiles/{profileId}/addresses`: Create client address
- `GetUnmaskedClientAddresses` — `GET /api/storage/profile-system/profiles/{profileId}/addresses/unmask`: Get unmasked client addresses
- `GetAddress` — `GET /api/storage/profile-system/profiles/{profileId}/addresses/{addressId}`: Get address
- `DeleteAddress` — `DELETE /api/storage/profile-system/profiles/{profileId}/addresses/{addressId}`: Delete address
- `UpdateClientAddress` — `PATCH /api/storage/profile-system/profiles/{profileId}/addresses/{addressId}`: Update client address
- `GetUnmaskedAddress` — `GET /api/storage/profile-system/profiles/{profileId}/addresses/{addressId}/unmask`: Get unmasked address
- `GetAddressByVersion` — `GET /api/storage/profile-system/profiles/{profileId}/addresses/{addressId}/versions/{addressVersionId}`: Get address by version
- `GetUnmaskedAddressByVersion` — `GET /api/storage/profile-system/profiles/{profileId}/addresses/{addressId}/versions/{addressVersionId}/unmask`: Get unmasked address by version
- `GetPurchaseInformation` — `GET /api/storage/profile-system/profiles/{profileId}/purchase-info`: Get purchase information
- `CreatePurchaseInformation` — `POST /api/storage/profile-system/profiles/{profileId}/purchase-info`: Create purchase information
- `DeletePurchaseInformation` — `DELETE /api/storage/profile-system/profiles/{profileId}/purchase-info`: Delete purchase information
- `UpdatePurchaseInformation` — `PATCH /api/storage/profile-system/profiles/{profileId}/purchase-info`: Update purchase information
- `GetUnmaskedPurchaseInformation` — `GET /api/storage/profile-system/profiles/{profileId}/purchase-info/unmask`: Get unmasked purchase information
- `GetUnmaskedProfile` — `GET /api/storage/profile-system/profiles/{profileId}/unmask`: Get unmasked profile
- `GetProfileByVersion` — `GET /api/storage/profile-system/profiles/{profileId}/versions/{profileVersionId}`: Get profile by version
- `GetUnmaskedProfileByVersion` — `GET /api/storage/profile-system/profiles/{profileId}/versions/{profileVersionId}/unmask`: Get unmasked profile by version
- `CreateProspect` — `POST /api/storage/profile-system/prospects`: Create prospect
- `GetProspect` — `GET /api/storage/profile-system/prospects/{prospectId}`: Get prospect
- `DeleteProspect` — `DELETE /api/storage/profile-system/prospects/{prospectId}`: Delete prospect

## Verify

Run `bun test` inside `packages/apisguru-apis-vtex.local-profile-system-1.0-openapi/`.
