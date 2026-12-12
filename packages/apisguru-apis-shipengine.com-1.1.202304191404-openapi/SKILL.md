---
name: apisguru-apis-shipengine-com-1-1-202304191404-openapi
description: Call the ShipEngine API API (version 1.1.202304191404, 90 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-shipengine.com-1.1.202304191404-openapi. Use when a task mentions ShipEngine API or operations such as listaccountsettings, listaccountimages, createaccountimage.
---

# ShipEngine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ShipEngine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-shipengine.com-1.1.202304191404-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-shipengine.com-1.1.202304191404-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.shipengine.com`.
4. Authentication: API key (`apikey`).

## Operations (25 of 90 shown)

- `listaccountsettings` — `GET /v1/account/settings`: List Account Settings
- `listaccountimages` — `GET /v1/account/settings/images`: List Account Images
- `createaccountimage` — `POST /v1/account/settings/images`: Create an Account Image
- `getaccountsettingsimagesbyid` — `GET /v1/account/settings/images/{label_image_id}`: Get Account Image By ID
- `updateaccountsettingsimagesbyid` — `PUT /v1/account/settings/images/{label_image_id}`: Update Account Image By ID
- `deleteaccountimagebyid` — `DELETE /v1/account/settings/images/{label_image_id}`: Delete Account Image By Id
- `parseaddress` — `PUT /v1/addresses/recognize`: Parse an address
- `validateaddress` — `POST /v1/addresses/validate`: Validate An Address
- `listbatches` — `GET /v1/batches`: List Batches
- `createbatch` — `POST /v1/batches`: Create A Batch
- `getbatchbyexternalid` — `GET /v1/batches/external_batch_id/{external_batch_id}`: Get Batch By External ID
- `getbatchbyid` — `GET /v1/batches/{batch_id}`: Get Batch By ID
- `updatebatch` — `PUT /v1/batches/{batch_id}`: Update Batch By Id
- `deletebatch` — `DELETE /v1/batches/{batch_id}`: Delete Batch By Id
- `addtobatch` — `POST /v1/batches/{batch_id}/add`: Add to a Batch
- `listbatcherrors` — `GET /v1/batches/{batch_id}/errors`: Get Batch Errors
- `processbatch` — `POST /v1/batches/{batch_id}/process/labels`: Process Batch ID Labels
- `removefrombatch` — `POST /v1/batches/{batch_id}/remove`: Remove From Batch
- `listcarriers` — `GET /v1/carriers`: List Carriers
- `getcarrierbyid` — `GET /v1/carriers/{carrier_id}`: Get Carrier By ID
- `addfundstocarrier` — `PUT /v1/carriers/{carrier_id}/add_funds`: Add Funds To Carrier
- `getcarrieroptions` — `GET /v1/carriers/{carrier_id}/options`: Get Carrier Options
- `listcarrierpackagetypes` — `GET /v1/carriers/{carrier_id}/packages`: List Carrier Package Types
- `listcarrierservices` — `GET /v1/carriers/{carrier_id}/services`: List Carrier Services
- `connectcarrier` — `POST /v1/connections/carriers/{carrier_name}`: Connect a carrier account

## Verify

Run `bun test` inside `packages/apisguru-apis-shipengine.com-1.1.202304191404-openapi/`.
