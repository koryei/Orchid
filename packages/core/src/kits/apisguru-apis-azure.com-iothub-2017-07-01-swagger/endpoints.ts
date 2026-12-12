/**
 * Endpoint table of the Azure IoT Hub Resource Provider (api-version
 * 2017-07-01).
 *
 * Every operation is one short row `[method, path, operationId, methodName]`;
 * the SDK manifest, the SDK method surface and the MCP catalogue are all
 * expanded from these rows, so an operation is never typed out twice.
 */

/** One OpenAPI operation of the manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row: HTTP method, path template, operation id and SDK method name. */
export type EndpointRow = readonly [method: string, path: string, operationId: string, methodName: string];

/** Operations of the IoT Hub REST API resource provider. */
export const OPERATIONS_PATH = "/providers/Microsoft.Devices/operations";

/** All IoT hubs of one subscription. */
export const SUBSCRIPTION_HUBS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";

/** Name availability check of one subscription. */
export const NAME_AVAILABILITY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability";

/** All IoT hubs of one resource group. */
export const RESOURCE_GROUP_HUBS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";

/** One IoT hub. */
export const HUB_PATH = `${RESOURCE_GROUP_HUBS_PATH}/{resourceName}`;

/** One certificate of an IoT hub. */
export const CERT_PATH = `${HUB_PATH}/certificates/{certificateName}`;

/** All consumer groups of one Event Hub-compatible endpoint. */
export const CONSUMER_GROUPS_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;

/** One consumer group of one Event Hub-compatible endpoint. */
export const CONSUMER_GROUP_PATH = `${CONSUMER_GROUPS_PATH}/{name}`;

/** Every operation of the OpenAPI document, in Paths object order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", OPERATIONS_PATH, "Operations_List", "operationsList"],
  ["GET", SUBSCRIPTION_HUBS_PATH, "IotHubResource_ListBySubscription", "listBySubscription"],
  ["POST", NAME_AVAILABILITY_PATH, "IotHubResource_CheckNameAvailability", "checkNameAvailability"],
  ["GET", RESOURCE_GROUP_HUBS_PATH, "IotHubResource_ListByResourceGroup", "listByResourceGroup"],
  ["DELETE", HUB_PATH, "IotHubResource_Delete", "delete"],
  ["GET", HUB_PATH, "IotHubResource_Get", "get"],
  ["PUT", HUB_PATH, "IotHubResource_CreateOrUpdate", "createOrUpdate"],
  ["POST", `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`, "IotHubResource_GetKeysForKeyName", "getKeysForKeyName"],
  ["GET", `${HUB_PATH}/IotHubStats`, "IotHubResource_GetStats", "getStats"],
  ["GET", `${HUB_PATH}/certificates`, "Certificates_ListByIotHub", "listCertificates"],
  ["DELETE", CERT_PATH, "Certificates_Delete", "deleteCertificate"],
  ["GET", CERT_PATH, "Certificates_Get", "getCertificate"],
  ["PUT", CERT_PATH, "Certificates_CreateOrUpdate", "createOrUpdateCertificate"],
  ["POST", `${CERT_PATH}/generateVerificationCode`, "Certificates_GenerateVerificationCode", "generateVerificationCode"],
  ["POST", `${CERT_PATH}/verify`, "Certificates_Verify", "verifyCertificate"],
  [
    "GET",
    CONSUMER_GROUPS_PATH,
    "IotHubResource_ListEventHubConsumerGroups",
    "listEventHubConsumerGroups",
  ],
  [
    "DELETE",
    CONSUMER_GROUP_PATH,
    "IotHubResource_DeleteEventHubConsumerGroup",
    "deleteEventHubConsumerGroup",
  ],
  ["GET", CONSUMER_GROUP_PATH, "IotHubResource_GetEventHubConsumerGroup", "getEventHubConsumerGroup"],
  ["PUT", CONSUMER_GROUP_PATH, "IotHubResource_CreateEventHubConsumerGroup", "createEventHubConsumerGroup"],
  ["POST", `${HUB_PATH}/exportDevices`, "IotHubResource_ExportDevices", "exportDevices"],
  ["POST", `${HUB_PATH}/importDevices`, "IotHubResource_ImportDevices", "importDevices"],
  ["GET", `${HUB_PATH}/jobs`, "IotHubResource_ListJobs", "listJobs"],
  ["GET", `${HUB_PATH}/jobs/{jobId}`, "IotHubResource_GetJob", "getJob"],
  ["POST", `${HUB_PATH}/listkeys`, "IotHubResource_ListKeys", "listKeys"],
  ["GET", `${HUB_PATH}/quotaMetrics`, "IotHubResource_GetQuotaMetrics", "getQuotaMetrics"],
  ["GET", `${HUB_PATH}/skus`, "IotHubResource_GetValidSkus", "getValidSkus"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `IotHubResource_Get` becomes `iot_hub_resource_get`, the tool convention. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}
