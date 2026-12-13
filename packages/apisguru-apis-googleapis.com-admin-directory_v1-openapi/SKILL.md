---
name: apisguru-apis-googleapis-com-admin-directory-v1-openapi
description: Call the Admin SDK API API (version directoryv1, 123 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-admin-directoryv1-openapi. Use when a task mentions Admin SDK API or operations such as directory.chromeosdevices.list, directory.chromeosdevices.moveDevicesToOu, directory.chromeosdevices.get.
---

# Admin SDK API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Admin SDK API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-admin-directory_v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-admin-directory_v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://admin.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 123 shown)

- `directory.chromeosdevices.list` — `GET /admin/directory/v1/customer/{customerId}/devices/chromeos`: Retrieves a paginated list of Chrome OS devices within an account.
- `directory.chromeosdevices.moveDevicesToOu` — `POST /admin/directory/v1/customer/{customerId}/devices/chromeos/moveDevicesToOu`: Moves or inserts multiple Chrome OS devices to an organizational unit.
- `directory.chromeosdevices.get` — `GET /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}`: Retrieves a Chrome OS device's properties.
- `directory.chromeosdevices.update` — `PUT /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}`: Updates a device's updatable properties, such as annotatedUser, annotatedLocation, notes…
- `directory.chromeosdevices.patch` — `PATCH /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}`: Updates a device's updatable properties, such as annotatedUser, annotatedLocation, notes…
- `admin.customer.devices.chromeos.commands.get` — `GET /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}/commands/{commandId}`: Gets command data a specific command issued to the device.
- `admin.customer.devices.chromeos.issueCommand` — `POST /admin/directory/v1/customer/{customerId}/devices/chromeos/{deviceId}:issueCommand`: Issues a command for the device to execute.
- `directory.chromeosdevices.action` — `POST /admin/directory/v1/customer/{customerId}/devices/chromeos/{resourceId}/action`: Use…
- `admin.customer.devices.chromeos.batchChangeStatus` — `POST /admin/directory/v1/customer/{customerId}/devices/chromeos:batchChangeStatus`: Changes the status of a batch of ChromeOS devices.
- `directory.mobiledevices.list` — `GET /admin/directory/v1/customer/{customerId}/devices/mobile`: Retrieves a paginated list of all user-owned mobile devices for an account.
- `directory.mobiledevices.get` — `GET /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}`: Retrieves a mobile device's properties.
- `directory.mobiledevices.delete` — `DELETE /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}`: Removes a mobile device.
- `directory.mobiledevices.action` — `POST /admin/directory/v1/customer/{customerId}/devices/mobile/{resourceId}/action`: Takes an action that affects a mobile device.
- `directory.orgunits.list` — `GET /admin/directory/v1/customer/{customerId}/orgunits`: Retrieves a list of all organizational units for an account.
- `directory.orgunits.insert` — `POST /admin/directory/v1/customer/{customerId}/orgunits`: Adds an organizational unit.
- `directory.orgunits.get` — `GET /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}`: Retrieves an organizational unit.
- `directory.orgunits.update` — `PUT /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}`: Updates an organizational unit.
- `directory.orgunits.delete` — `DELETE /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}`: Removes an organizational unit.
- `directory.orgunits.patch` — `PATCH /admin/directory/v1/customer/{customerId}/orgunits/{orgUnitPath}`: Updates an organizational unit.
- `directory.schemas.list` — `GET /admin/directory/v1/customer/{customerId}/schemas`: Retrieves all schemas for a customer.
- `directory.schemas.insert` — `POST /admin/directory/v1/customer/{customerId}/schemas`: Creates a schema.
- `directory.schemas.get` — `GET /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}`: Retrieves a schema.
- `directory.schemas.update` — `PUT /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}`: Updates a schema.
- `directory.schemas.delete` — `DELETE /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}`: Deletes a schema.
- `directory.schemas.patch` — `PATCH /admin/directory/v1/customer/{customerId}/schemas/{schemaKey}`: Patches a schema.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-admin-directory_v1-openapi/`.
