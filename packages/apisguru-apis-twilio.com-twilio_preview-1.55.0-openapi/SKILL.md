---
name: apisguru-apis-twilio-com-twilio-preview-1-55-0-openapi
description: Call the Twilio - Preview API (version 1.55.0, 99 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliopreview-1.55.0-openapi. Use when a task mentions Twilio - Preview or operations such as ListDeployedDevicesFleet, CreateDeployedDevicesFleet, ListDeployedDevicesCertificate.
---

# Twilio - Preview

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Preview API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_preview-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_preview-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://preview.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 99 shown)

- `ListDeployedDevicesFleet` — `GET /DeployedDevices/Fleets`: Retrieve a list of all Fleets belonging to your account.
- `CreateDeployedDevicesFleet` — `POST /DeployedDevices/Fleets`: Create a new Fleet for scoping of deployed devices within your account.
- `ListDeployedDevicesCertificate` — `GET /DeployedDevices/Fleets/{FleetSid}/Certificates`: Retrieve a list of all Certificate credentials belonging to the Fleet.
- `CreateDeployedDevicesCertificate` — `POST /DeployedDevices/Fleets/{FleetSid}/Certificates`: Enroll a new Certificate credential to the Fleet, optionally giving it a friendly name and…
- `FetchDeployedDevicesCertificate` — `GET /DeployedDevices/Fleets/{FleetSid}/Certificates/{Sid}`: Fetch information about a specific Certificate credential in the Fleet.
- `UpdateDeployedDevicesCertificate` — `POST /DeployedDevices/Fleets/{FleetSid}/Certificates/{Sid}`: Update the given properties of a specific Certificate credential in the Fleet, giving it a…
- `DeleteDeployedDevicesCertificate` — `DELETE /DeployedDevices/Fleets/{FleetSid}/Certificates/{Sid}`: Unregister a specific Certificate credential from the Fleet, effectively disallowing any inbound…
- `ListDeployedDevicesDeployment` — `GET /DeployedDevices/Fleets/{FleetSid}/Deployments`: Retrieve a list of all Deployments belonging to the Fleet.
- `CreateDeployedDevicesDeployment` — `POST /DeployedDevices/Fleets/{FleetSid}/Deployments`: Create a new Deployment in the Fleet, optionally giving it a friendly name and linking to a…
- `FetchDeployedDevicesDeployment` — `GET /DeployedDevices/Fleets/{FleetSid}/Deployments/{Sid}`: Fetch information about a specific Deployment in the Fleet.
- `UpdateDeployedDevicesDeployment` — `POST /DeployedDevices/Fleets/{FleetSid}/Deployments/{Sid}`: Update the given properties of a specific Deployment credential in the Fleet, giving it a friendly…
- `DeleteDeployedDevicesDeployment` — `DELETE /DeployedDevices/Fleets/{FleetSid}/Deployments/{Sid}`: Delete a specific Deployment from the Fleet, leaving associated devices effectively undeployed.
- `ListDeployedDevicesDevice` — `GET /DeployedDevices/Fleets/{FleetSid}/Devices`: Retrieve a list of all Devices belonging to the Fleet.
- `CreateDeployedDevicesDevice` — `POST /DeployedDevices/Fleets/{FleetSid}/Devices`: Create a new Device in the Fleet, optionally giving it a unique name, friendly name, and assigning…
- `FetchDeployedDevicesDevice` — `GET /DeployedDevices/Fleets/{FleetSid}/Devices/{Sid}`: Fetch information about a specific Device in the Fleet.
- `UpdateDeployedDevicesDevice` — `POST /DeployedDevices/Fleets/{FleetSid}/Devices/{Sid}`: Update the given properties of a specific Device in the Fleet, giving it a friendly name…
- `DeleteDeployedDevicesDevice` — `DELETE /DeployedDevices/Fleets/{FleetSid}/Devices/{Sid}`: Delete a specific Device from the Fleet, also removing it from associated Deployments.
- `ListDeployedDevicesKey` — `GET /DeployedDevices/Fleets/{FleetSid}/Keys`: Retrieve a list of all Keys credentials belonging to the Fleet.
- `CreateDeployedDevicesKey` — `POST /DeployedDevices/Fleets/{FleetSid}/Keys`: Create a new Key credential in the Fleet, optionally giving it a friendly name and assigning to a…
- `FetchDeployedDevicesKey` — `GET /DeployedDevices/Fleets/{FleetSid}/Keys/{Sid}`: Fetch information about a specific Key credential in the Fleet.
- `UpdateDeployedDevicesKey` — `POST /DeployedDevices/Fleets/{FleetSid}/Keys/{Sid}`: Update the given properties of a specific Key credential in the Fleet, giving it a friendly name…
- `DeleteDeployedDevicesKey` — `DELETE /DeployedDevices/Fleets/{FleetSid}/Keys/{Sid}`: Delete a specific Key credential from the Fleet, effectively disallowing any inbound client…
- `FetchDeployedDevicesFleet` — `GET /DeployedDevices/Fleets/{Sid}`: Fetch information about a specific Fleet in your account.
- `UpdateDeployedDevicesFleet` — `POST /DeployedDevices/Fleets/{Sid}`: Update the friendly name property of a specific Fleet in your account.
- `DeleteDeployedDevicesFleet` — `DELETE /DeployedDevices/Fleets/{Sid}`: Delete a specific Fleet from your account, also destroys all nested resources: Devices…

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_preview-1.55.0-openapi/`.
