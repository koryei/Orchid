---
name: apisguru-apis-amazonaws-com-greengrassv2-2020-11-30-openapi
description: Call the AWS IoT Greengrass V2 API (version 2020-11-30, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-greengrassv2-2020-11-30-openapi. Use when a task mentions AWS IoT Greengrass V2 or operations such as GetServiceRoleForAccount, AssociateServiceRoleToAccount, DisassociateServiceRoleFromAccount.
---

# AWS IoT Greengrass V2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS IoT Greengrass V2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-greengrassv2-2020-11-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-greengrassv2-2020-11-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://greengrass.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 29 shown)

- `GetServiceRoleForAccount` — `GET /greengrass/servicerole`: Gets the service role associated with IoT Greengrass for your Amazon Web Services account in this…
- `AssociateServiceRoleToAccount` — `PUT /greengrass/servicerole`: Associates a Greengrass service role with IoT Greengrass for your Amazon Web Services account in…
- `DisassociateServiceRoleFromAccount` — `DELETE /greengrass/servicerole`: Disassociates the Greengrass service role from IoT Greengrass for your Amazon Web Services account…
- `BatchAssociateClientDeviceWithCoreDevice` — `POST /greengrass/v2/coreDevices/{coreDeviceThingName}/associateClientDevices`: Associates a list of client devices with a core device.
- `BatchDisassociateClientDeviceFromCoreDevice` — `POST /greengrass/v2/coreDevices/{coreDeviceThingName}/disassociateClientDevices`: Disassociates a list of client devices from a core device.
- `CancelDeployment` — `POST /greengrass/v2/deployments/{deploymentId}/cancel`: Cancels a deployment.
- `CreateComponentVersion` — `POST /greengrass/v2/createComponentVersion`: Creates a component.
- `ListDeployments` — `GET /greengrass/v2/deployments`: Retrieves a paginated list of deployments.
- `CreateDeployment` — `POST /greengrass/v2/deployments`: Creates a continuous deployment for a target, which is a Greengrass core device or group of core…
- `GetComponent` — `GET /greengrass/v2/components/{arn}`: Gets the recipe for a version of a component.
- `DeleteComponent` — `DELETE /greengrass/v2/components/{arn}`: Deletes a version of a component from IoT Greengrass.
- `GetCoreDevice` — `GET /greengrass/v2/coreDevices/{coreDeviceThingName}`: Retrieves metadata for a Greengrass core device.
- `DeleteCoreDevice` — `DELETE /greengrass/v2/coreDevices/{coreDeviceThingName}`: Deletes a Greengrass core device, which is an IoT thing.
- `GetDeployment` — `GET /greengrass/v2/deployments/{deploymentId}`: Gets a deployment.
- `DeleteDeployment` — `DELETE /greengrass/v2/deployments/{deploymentId}`: Deletes a deployment.
- `DescribeComponent` — `GET /greengrass/v2/components/{arn}/metadata`: Retrieves metadata for a version of a component.
- `GetComponentVersionArtifact` — `GET /greengrass/v2/components/{arn}/artifacts/{artifactName}`: Gets the pre-signed URL to download a public or a Lambda component artifact.
- `GetConnectivityInfo` — `GET /greengrass/things/{thingName}/connectivityInfo`: Retrieves connectivity information for a Greengrass core device.
- `UpdateConnectivityInfo` — `PUT /greengrass/things/{thingName}/connectivityInfo`: Updates connectivity information for a Greengrass core device.
- `ListClientDevicesAssociatedWithCoreDevice` — `GET /greengrass/v2/coreDevices/{coreDeviceThingName}/associatedClientDevices`: Retrieves a paginated list of client devices that are associated with a core device.
- `ListComponentVersions` — `GET /greengrass/v2/components/{arn}/versions`: Retrieves a paginated list of all versions for a component.
- `ListComponents` — `GET /greengrass/v2/components`: Retrieves a paginated list of component summaries.
- `ListCoreDevices` — `GET /greengrass/v2/coreDevices`: Retrieves a paginated list of Greengrass core devices.
- `ListEffectiveDeployments` — `GET /greengrass/v2/coreDevices/{coreDeviceThingName}/effectiveDeployments`: Retrieves a paginated list of deployment jobs that IoT Greengrass sends to Greengrass core devices.
- `ListInstalledComponents` — `GET /greengrass/v2/coreDevices/{coreDeviceThingName}/installedComponents`: Retrieves a paginated list of the components that a Greengrass core device runs.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-greengrassv2-2020-11-30-openapi/`.
