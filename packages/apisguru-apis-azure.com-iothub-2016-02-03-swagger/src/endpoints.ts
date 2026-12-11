/**
 * The OpenAPI operation manifest plus the path templates shared with the
 * client and the MCP server.
 */
import type { EndpointSpec } from "./types";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const DEVICES = "/providers/Microsoft.Devices";
const HUBS = `${RG}${DEVICES}/IotHubs`;

/** Path of a single IoT hub. */
export const HUB_PATH = `${HUBS}/{resourceName}`;
/** Path of one Event Hub-compatible consumer group. */
export const CONSUMER_GROUP_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

type Row = readonly [method: string, path: string, operationId: string];

const ROWS: readonly Row[] = [
  ["GET", `${SUB}${DEVICES}/IotHubs`, "IotHubResource_ListBySubscription"],
  ["POST", `${SUB}${DEVICES}/checkNameAvailability`, "IotHubResource_CheckNameAvailability"],
  ["GET", HUBS, "IotHubResource_ListByResourceGroup"],
  ["DELETE", HUB_PATH, "IotHubResource_Delete"],
  ["GET", HUB_PATH, "IotHubResource_Get"],
  ["PUT", HUB_PATH, "IotHubResource_CreateOrUpdate"],
  ["POST", `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`, "IotHubResource_GetKeysForKeyName"],
  ["GET", `${HUB_PATH}/IotHubStats`, "IotHubResource_GetStats"],
  [
    "GET",
    `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
    "IotHubResource_ListEventHubConsumerGroups",
  ],
  ["DELETE", CONSUMER_GROUP_PATH, "IotHubResource_DeleteEventHubConsumerGroup"],
  ["GET", CONSUMER_GROUP_PATH, "IotHubResource_GetEventHubConsumerGroup"],
  ["PUT", CONSUMER_GROUP_PATH, "IotHubResource_CreateEventHubConsumerGroup"],
  ["POST", `${HUB_PATH}/exportDevices`, "IotHubResource_ExportDevices"],
  ["POST", `${HUB_PATH}/importDevices`, "IotHubResource_ImportDevices"],
  ["GET", `${HUB_PATH}/jobs`, "IotHubResource_ListJobs"],
  ["GET", `${HUB_PATH}/jobs/{jobId}`, "IotHubResource_GetJob"],
  ["POST", `${HUB_PATH}/listkeys`, "IotHubResource_ListKeys"],
  ["GET", `${HUB_PATH}/quotaMetrics`, "IotHubResource_GetQuotaMetrics"],
  ["GET", `${HUB_PATH}/skus`, "IotHubResource_GetValidSkus"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
