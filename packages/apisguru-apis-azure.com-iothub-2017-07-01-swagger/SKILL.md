---
name: apisguru-apis-azure-com-iothub-2017-07-01-swagger
description: Call the iotHubClient API (version 2017-07-01, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-iothub-2017-07-01-swagger. Use when a task mentions iotHubClient or operations such as OperationsList, IotHubResourceListBySubscription, IotHubResourceCheckNameAvailability.
---

# iotHubClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the iotHubClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-iothub-2017-07-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-iothub-2017-07-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 26 shown)

- `OperationsList` — `GET /providers/Microsoft.Devices/operations`: Lists all of the available IoT Hub REST API operations.
- `IotHubResourceListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs`: Get all the IoT hubs in a subscription.
- `IotHubResourceCheckNameAvailability` — `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability`: Check if an IoT hub name is available.
- `IotHubResourceListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs`: Get all the IoT hubs in a resource group.
- `IotHubResourceGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}`: Get the non-security related metadata of an IoT hub.
- `IotHubResourceCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}`: Create or update the metadata of an IoT hub.
- `IotHubResourceDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}`: Delete an IoT hub.
- `IotHubResourceGetKeysForKeyName` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys`: Get a shared access policy by name from an IoT hub. For more information, see…
- `IotHubResourceGetStats` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats`: Get the statistics from an IoT hub.
- `CertificatesListByIotHub` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates`: Get the certificate list.
- `CertificatesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}`: Get the certificate.
- `CertificatesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}`: Upload the certificate to the IoT hub.
- `CertificatesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}`: Delete an X509 certificate.
- `CertificatesGenerateVerificationCode` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode`: Generate verification code for proof of possession flow.
- `CertificatesVerify` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify`: Verify certificate's private key possession.
- `IotHubResourceListEventHubConsumerGroups` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`: Get a list of the consumer groups in the Event Hub-compatible device-to-cloud endpoint in an IoT…
- `IotHubResourceGetEventHubConsumerGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`: Get a consumer group from the Event Hub-compatible device-to-cloud endpoint for an IoT hub.
- `IotHubResourceCreateEventHubConsumerGroup` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`: Add a consumer group to an Event Hub-compatible endpoint in an IoT hub.
- `IotHubResourceDeleteEventHubConsumerGroup` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`: Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub.
- `IotHubResourceExportDevices` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices`: Exports all the device identities in the IoT hub identity registry to an Azure Storage blob…
- `IotHubResourceImportDevices` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices`: Import, update, or delete device identities in the IoT hub identity registry from a blob. For more…
- `IotHubResourceListJobs` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs`: Get a list of all the jobs in an IoT hub. For more information, see…
- `IotHubResourceGetJob` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}`: Get the details of a job from an IoT hub. For more information, see…
- `IotHubResourceListKeys` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys`: Get the security metadata for an IoT hub. For more information, see…
- `IotHubResourceGetQuotaMetrics` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics`: Get the quota metrics for an IoT hub.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-iothub-2017-07-01-swagger/`.
