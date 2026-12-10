/**
 * Shared fixtures for the SDK and MCP test suites.
 *
 * The mock HTTP helpers live in `./http-mock`; they are re-exported here so a
 * test file can import everything it needs from a single module.
 */
import type {
  EventHubConsumerGroupInfo,
  IotHubDescription,
  IotHubDescriptionListResult,
  JobResponse,
  RegistryStatistics,
} from "../src/client";

export { json, mockFetch, type Recorded } from "./http-mock";

/** Subscription used across the suites. */
export const SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";

/** Resource group used across the suites. */
export const RESOURCE_GROUP = "rg-orchid";

/** IoT hub name used across the suites. */
export const HUB_NAME = "hub-orchid";

/** Path parameters shared by every hub-scoped operation. */
export const HUB_PARAMS = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  resourceName: HUB_NAME,
} as const;

/** A representative IoT hub description. */
export const HUB: IotHubDescription = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Devices/IotHubs/${HUB_NAME}`,
  location: "westus",
  name: HUB_NAME,
  resourcegroup: RESOURCE_GROUP,
  subscriptionid: SUBSCRIPTION_ID,
  sku: { capacity: 1, name: "S1", tier: "Standard" },
  properties: { hostName: `${HUB_NAME}.azure-devices.net`, provisioningState: "Succeeded" },
};

/** A paginated list of IoT hubs. */
export const HUB_LIST: IotHubDescriptionListResult = {
  nextLink: "https://management.azure.com/next",
  value: [HUB],
};

/** Identity registry statistics. */
export const STATS: RegistryStatistics = {
  disabledDeviceCount: 2,
  enabledDeviceCount: 7,
  totalDeviceCount: 9,
};

/** A representative Event Hub consumer group. */
export const CONSUMER_GROUP: EventHubConsumerGroupInfo = {
  id: "events/$Default",
  name: "$Default",
  tags: { origin: "sdk" },
};

/** A representative completed job. */
export const JOB: JobResponse = {
  jobId: "job-1",
  status: "completed",
  type: "export",
  startTimeUtc: "Mon, 01 Jan 2024 00:00:00 GMT",
};
