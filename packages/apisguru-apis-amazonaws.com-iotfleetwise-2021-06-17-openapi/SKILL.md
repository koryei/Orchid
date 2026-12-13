---
name: apisguru-apis-amazonaws-com-iotfleetwise-2021-06-17-openapi
description: Call the AWS IoT FleetWise API (version 2021-06-17, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-iotfleetwise-2021-06-17-openapi. Use when a task mentions AWS IoT FleetWise or operations such as AssociateVehicleFleet, BatchCreateVehicle, BatchUpdateVehicle.
---

# AWS IoT FleetWise

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT FleetWise API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-iotfleetwise-2021-06-17-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-iotfleetwise-2021-06-17-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://iotfleetwise.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 50 shown)

- `AssociateVehicleFleet` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.AssociateVehicleFleet`: Adds, or associates, a vehicle with a fleet.
- `BatchCreateVehicle` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.BatchCreateVehicle`: Creates a group, or batch, of vehicles.
- `BatchUpdateVehicle` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.BatchUpdateVehicle`: Updates a group, or batch, of vehicles.
- `CreateCampaign` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.CreateCampaign`: Creates an orchestration of data collection rules.
- `CreateDecoderManifest` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.CreateDecoderManifest`: Creates the decoder manifest associated with a model manifest.
- `CreateFleet` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.CreateFleet`: Creates a fleet that represents a group of vehicles.
- `CreateModelManifest` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.CreateModelManifest`: Creates a vehicle model (model manifest) that specifies signals (attributes, branches, sensors…
- `CreateSignalCatalog` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.CreateSignalCatalog`: Creates a collection of standardized signals that can be reused to create vehicle models.
- `CreateVehicle` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.CreateVehicle`: Creates a vehicle, which is an instance of a vehicle model (model manifest).
- `DeleteCampaign` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DeleteCampaign`: Deletes a data collection campaign.
- `DeleteDecoderManifest` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DeleteDecoderManifest`: Deletes a decoder manifest.
- `DeleteFleet` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DeleteFleet`: Deletes a fleet.
- `DeleteModelManifest` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DeleteModelManifest`: Deletes a vehicle model (model manifest).
- `DeleteSignalCatalog` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DeleteSignalCatalog`: Deletes a signal catalog.
- `DeleteVehicle` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DeleteVehicle`: Deletes a vehicle and removes it from any campaigns.
- `DisassociateVehicleFleet` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.DisassociateVehicleFleet`: Removes, or disassociates, a vehicle from a fleet.
- `GetCampaign` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetCampaign`: Retrieves information about a campaign.
- `GetDecoderManifest` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetDecoderManifest`: Retrieves information about a created decoder manifest.
- `GetFleet` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetFleet`: Retrieves information about a fleet.
- `GetLoggingOptions` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetLoggingOptions`: Retrieves the logging options.
- `GetModelManifest` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetModelManifest`: Retrieves information about a vehicle model (model manifest).
- `GetRegisterAccountStatus` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetRegisterAccountStatus`: Retrieves information about the status of registering your Amazon Web Services account, IAM, and…
- `GetSignalCatalog` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetSignalCatalog`: Retrieves information about a signal catalog.
- `GetVehicle` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetVehicle`: Retrieves information about a vehicle.
- `GetVehicleStatus` — `POST /#X-Amz-Target=IoTAutobahnControlPlane.GetVehicleStatus`: Retrieves information about the status of a vehicle with any associated campaigns.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-iotfleetwise-2021-06-17-openapi/`.
