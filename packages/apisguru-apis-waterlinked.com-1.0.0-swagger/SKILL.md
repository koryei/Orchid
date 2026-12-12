---
name: apisguru-apis-waterlinked-com-1-0-0-swagger
description: Call the The Water Linked Underwater GPS API API (version 1.0.0, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-waterlinked.com-1.0.0-swagger. Use when a task mentions The Water Linked Underwater GPS API or operations such as aboutApiVersion, aboutGet, aboutFactoryReset.
---

# The Water Linked Underwater GPS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the The Water Linked Underwater GPS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-waterlinked.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-waterlinked.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://demo.waterlinked.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 38 shown)

- `aboutApiVersion` — `GET /api/`: ApiVersion about
- `aboutGet` — `GET /api/v1/about`: Get about
- `aboutFactoryReset` — `POST /api/v1/about/factoryreset`: FactoryReset about
- `aboutLED` — `GET /api/v1/about/led`: LED about
- `aboutStatus` — `GET /api/v1/about/status`: Status about
- `aboutTemperature` — `GET /api/v1/about/temperature`: Temperature about
- `configGetAntennaConfig` — `GET /api/v1/config/antenna`: GetAntennaConfig config
- `configModifyAntennaConfig` — `PUT /api/v1/config/antenna`: ModifyAntennaConfig config
- `configGet` — `GET /api/v1/config/generic`: Get config
- `configModify` — `PUT /api/v1/config/generic`: Modify config
- `configGetIP` — `GET /api/v1/config/ip`: GetIP config
- `configModifyIP` — `PUT /api/v1/config/ip`: ModifyIP config
- `configListReceiver` — `GET /api/v1/config/receivers/`: ListReceiver config
- `configShowReceiver` — `GET /api/v1/config/receivers/{ID}`: ShowReceiver config
- `configModifyReceiver` — `PUT /api/v1/config/receivers/{ID}`: ModifyReceiver config
- `configGetWIFI` — `GET /api/v1/config/wifi`: GetWIFI config
- `configModifyWIFI` — `PUT /api/v1/config/wifi`: ModifyWIFI config
- `externalSetDepth` — `PUT /api/v1/external/depth`: SetDepth external
- `externalGetVehicleIMU` — `GET /api/v1/external/imu`: GetVehicleIMU external
- `externalSetVehicleIMU` — `PUT /api/v1/external/imu`: SetVehicleIMU external
- `externalSetMaster` — `PUT /api/v1/external/master`: SetMaster external
- `externalGetOrientation` — `GET /api/v1/external/orientation`: GetOrientation external
- `externalSetOrientation` — `PUT /api/v1/external/orientation`: SetOrientation external
- `imuGet` — `GET /api/v1/imu/calibrate`: Get imu
- `imuCalibrate` — `POST /api/v1/imu/calibrate`: Calibrate imu

## Verify

Run `bun test` inside `packages/apisguru-apis-waterlinked.com-1.0.0-swagger/`.
