---
name: apisguru-apis-googleapis-com-cloudiot-v1-openapi
description: Call the Cloud IoT API API (version v1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudiot-v1-openapi. Use when a task mentions Cloud IoT API or operations such as cloudiot.projects.locations.registries.devices.get, cloudiot.projects.locations.registries.devices.delete, cloudiot.projects.locations.registries.devices.patch.
---

# Cloud IoT API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud IoT API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudiot-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudiot-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudiot.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `cloudiot.projects.locations.registries.devices.get` — `GET /v1/{name}`: Gets details about a device.
- `cloudiot.projects.locations.registries.devices.delete` — `DELETE /v1/{name}`: Deletes a device.
- `cloudiot.projects.locations.registries.devices.patch` — `PATCH /v1/{name}`: Updates a device.
- `cloudiot.projects.locations.registries.devices.configVersions.list` — `GET /v1/{name}/configVersions`: Lists the last few versions of the device configuration in descending order (i.e.: newest first).
- `cloudiot.projects.locations.registries.devices.states.list` — `GET /v1/{name}/states`: Lists the last few versions of the device state in descending order (i.e.: newest first).
- `cloudiot.projects.locations.registries.devices.modifyCloudToDeviceConfig` — `POST /v1/{name}:modifyCloudToDeviceConfig`: Modifies the configuration for the device, which is eventually sent from the Cloud IoT Core servers.
- `cloudiot.projects.locations.registries.devices.sendCommandToDevice` — `POST /v1/{name}:sendCommandToDevice`: Sends a command to the specified device.
- `cloudiot.projects.locations.registries.groups.devices.list` — `GET /v1/{parent}/devices`: List devices in a device registry.
- `cloudiot.projects.locations.registries.devices.create` — `POST /v1/{parent}/devices`: Creates a device in a device registry.
- `cloudiot.projects.locations.registries.list` — `GET /v1/{parent}/registries`: Lists device registries.
- `cloudiot.projects.locations.registries.create` — `POST /v1/{parent}/registries`: Creates a device registry that contains devices.
- `cloudiot.projects.locations.registries.bindDeviceToGateway` — `POST /v1/{parent}:bindDeviceToGateway`: Associates the device with the gateway.
- `cloudiot.projects.locations.registries.unbindDeviceFromGateway` — `POST /v1/{parent}:unbindDeviceFromGateway`: Deletes the association between the device and the gateway.
- `cloudiot.projects.locations.registries.groups.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `cloudiot.projects.locations.registries.groups.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `cloudiot.projects.locations.registries.groups.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudiot-v1-openapi/`.
