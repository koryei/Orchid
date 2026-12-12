---
name: apisguru-apis-smart-me-com-v1-openapi
description: Call the smart-me API (version v1, 64 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-smart-me.com-v1-openapi. Use when a task mentions smart-me or operations such as AccessTokenPut, AccountLogin, POST /api/Account/login.
---

# smart-me

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the smart-me API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-smart-me.com-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-smart-me.com-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://smart-me.com:443`.
4. Authentication: HTTP Basic (`basic`).

## Operations (25 of 64 shown)

- `AccessTokenPut` — `PUT /api/AccessToken`: Creates a Access Token to write on a Card (e.g. NFC)
- `AccountLogin` — `GET /api/Account/login`
- `POST /api/Account/login`
- `ActionsPost` — `POST /api/Actions`: Set an action for the specified device.
- `ActionsGet` — `GET /api/Actions/{id}`: Gets all available Actions of a Device
- `AdditionalDeviceInformationGet` — `GET /api/AdditionalDeviceInformation/{id}`: Gets the additional information (e.g. Firmware Version) about a device.
- `CustomDeviceGet` — `GET /api/CustomDevice`: Gets all Custom Devices
- `CustomDevicePost` — `POST /api/CustomDevice`: Creates or updates a Custom Device or updates it's values.
- `GET /api/CustomDevice/{id}`: Gets a Custom Device by it's ID
- `DeviceBySerialGet` — `GET /api/DeviceBySerial`: Gets a Device by it's Serial Number. The Serial is the part before the "-".
- `DevicesGet` — `GET /api/Devices`: Gets all Devices
- `DevicesPost` — `POST /api/Devices`: Creates or updates a Device or updates it's values.
- `GET /api/Devices/{id}`: Gets a Device by it's ID
- `DevicesPut` — `PUT /api/Devices/{id}`: Updates the On/Off Switch on a device. For new implementations please use the "actions" command
- `DevicesByEnergyGet` — `GET /api/DevicesByEnergy`: Gets all Devices for an Energy Type
- `DevicesBySubTypeGet` — `GET /api/DevicesBySubType`: Gets all Devices by it's Sub Type (e.g. E-Charging Station)
- `FastSendDeviceValuesGet` — `GET /api/FastSendDeviceValues/{id}`: Force a device to send the data every second (if supported). This for about 30s. Don't use this…
- `FolderGet` — `GET /api/Folder/{id}`: Gets the Values for a folder or a meter
- `FolderMenuGet` — `GET /api/FolderMenu`: Gets the folder menu items (each item might contain child items)
- `FolderMenuPost` — `POST /api/FolderMenu`: Creates and updates the folder menu items
- `HealthGet` — `GET /api/Health`: A method returning HTTP 200 OK when queried. It is used by Kubernetes probes to determine whether…
- `MBusPost` — `POST /api/MBus`: M-BUS API: Adds data of a M-BUS Meter to the smart-me Cloud. Just send us the M-BUS Telegram…
- `MeterFolderInformationPost` — `POST /api/MeterFolderInformation`: Sets the Name of a Meter or a Folder
- `MeterFolderInformationGet` — `GET /api/MeterFolderInformation/{id}`: Beta: Gets the General Information for a Meter or a Folder
- `MeterValuesGet` — `GET /api/MeterValues/{id}`: Gets the Values for a Meter at a given Date. The first Value found before the given Date is…

## Verify

Run `bun test` inside `packages/apisguru-apis-smart-me.com-v1-openapi/`.
