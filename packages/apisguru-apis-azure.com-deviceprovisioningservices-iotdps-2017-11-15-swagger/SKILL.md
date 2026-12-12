---
name: apisguru-apis-azure-com-deviceprovisioningservices-iotdps-fa080
description: Call the iotDpsClient API (version 2017-11-15, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-deviceprovisioningservices-iotdps-2017-11-15-swagger. Use when a task mentions iotDpsClient or operations such as OperationsList, IotDpsResourceCheckProvisioningServiceNameAvailability, IotDpsResourceListBySubscription.
---

# iotDpsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the iotDpsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-deviceprovisioningservices-iotdps-2017-11-15-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-deviceprovisioningservices-iotdps-2017-11-15-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (18)

- `OperationsList` — `GET /providers/Microsoft.Devices/operations`: Lists all of the available Microsoft.Devices REST API operations.
- `IotDpsResourceCheckProvisioningServiceNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability`: Check if a provisioning service name is available.
- `IotDpsResourceListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices`: Get all the provisioning services in a subscription.
- `IotDpsResourceListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices`: Get a list of all provisioning services in the given resource group.
- `IotDpsResourceGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}`: Get the non-security related metadata of the provisioning service.
- `IotDpsResourceCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}`: Create or update the metadata of the provisioning service.
- `IotDpsResourceDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}`: Delete the Provisioning Service
- `IotDpsResourceUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}`: Update an existing provisioning service's tags.
- `DpsCertificateList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates`: Get all the certificates tied to the provisioning service.
- `DpsCertificateGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}`: Get the certificate from the provisioning service.
- `DpsCertificateCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}`: Upload the certificate to the provisioning service.
- `DpsCertificateDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}`: Delete the Provisioning Service Certificate.
- `DpsCertificateGenerateVerificationCode` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/generateVerificationCode`: Generate verification code for Proof of Possession.
- `DpsCertificateVerifyCertificate` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify`: Verify certificate's private key possession.
- `IotDpsResourceListKeysForKeyName` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/keys/{keyName}/listkeys`: Get a shared access policy by name from a provisioning service.
- `IotDpsResourceListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/listkeys`: Get the security metadata for a provisioning service.
- `IotDpsResourceGetOperationResult` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/operationresults/{operationId}`: Gets the status of a long running operation, such as create, update or delete a provisioning…
- `IotDpsResourcelistValidSkus` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/skus`: Get the list of valid SKUs for a provisioning service.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-deviceprovisioningservices-iotdps-2017-11-15-swagger/`.
