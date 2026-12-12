---
name: apisguru-apis-azure-com-iotcentral-preview-swagger
description: Call the Azure IoT Central API (version preview, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-iotcentral-preview-swagger. Use when a task mentions Azure IoT Central or operations such as ApiTokensList, ApiTokensGet, ApiTokensSet.
---

# Azure IoT Central

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure IoT Central API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-iotcentral-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-iotcentral-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local/api/preview`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 30 shown)

- `ApiTokensList` — `GET /apiTokens`: Get the list of API tokens in an application.
- `ApiTokensGet` — `GET /apiTokens/{token_id}`: Get an API token by ID.
- `ApiTokensSet` — `PUT /apiTokens/{token_id}`: Create a new API token in the application.
- `ApiTokensRemove` — `DELETE /apiTokens/{token_id}`: Delete an API token.
- `ContinuousDataExportsList` — `GET /continuousDataExports`: Get the list of continuous data exports in an application.
- `ContinuousDataExportsGet` — `GET /continuousDataExports/{export_id}`: Get a continuous data export by ID.
- `ContinuousDataExportsSet` — `PUT /continuousDataExports/{export_id}`: Create a new continuous data export or update an existing one by ID.
- `ContinuousDataExportsRemove` — `DELETE /continuousDataExports/{export_id}`: Delete a continuous data export.
- `DeviceTemplatesList` — `GET /deviceTemplates`: Get the list of device templates in an application
- `DeviceTemplatesGet` — `GET /deviceTemplates/{device_template_id}`: Get a device template by ID
- `DeviceTemplatesSet` — `PUT /deviceTemplates/{device_template_id}`: Create or update a device template by ID
- `DeviceTemplatesRemove` — `DELETE /deviceTemplates/{device_template_id}`: Delete a device template
- `DeviceTemplatesListDevices` — `GET /deviceTemplates/{device_template_id}/devices`: Get devices for a template
- `DeviceTemplatesGetMerged` — `GET /deviceTemplates/{device_template_id}/merged`: Get a merged device template by ID
- `DevicesList` — `GET /devices`: Get the list of devices in an application
- `DevicesGet` — `GET /devices/{device_id}`: Get a device by ID
- `DevicesSet` — `PUT /devices/{device_id}`: Create or update a device
- `DevicesRemove` — `DELETE /devices/{device_id}`: Delete a device
- `DevicesGetCloudProperties` — `GET /devices/{device_id}/cloudProperties`: Get device cloud properties
- `DevicesUpdateCloudProperties` — `PUT /devices/{device_id}/cloudProperties`: Update device cloud properties
- `DevicesGetCommandHistory` — `GET /devices/{device_id}/components/{component_name}/commands/{command_name}`: Get device command history
- `DevicesExecuteCommand` — `POST /devices/{device_id}/components/{component_name}/commands/{command_name}`: Execute a device command
- `DevicesGetComponentProperties` — `GET /devices/{device_id}/components/{component_name}/properties`: Get device properties for a specific component
- `DevicesUpdateComponentProperties` — `PUT /devices/{device_id}/components/{component_name}/properties`: Update device properties for a specific component
- `DevicesGetTelemetryValue` — `GET /devices/{device_id}/components/{component_name}/telemetry/{telemetry_name}`: Get device telemetry value

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-iotcentral-preview-swagger/`.
