import type {
  AccessPolicyListResponse,
  EnvironmentListResponse,
  EnvironmentResource,
  EventSourceListResponse,
  OperationListResult,
  ReferenceDataSetListResponse,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "rg1";
export const ENV_NAME = "env1";
export const ACCESS_POLICY_NAME = "ap1";
export const EVENT_SOURCE_NAME = "es1";
export const REFERENCE_DATA_SET_NAME = "rds1";
export const API_VERSION = "2017-11-15";

export const ENVIRONMENT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.TimeSeriesInsights/environments/${ENV_NAME}`;
export const ACCESS_POLICY_PATH = `${ENVIRONMENT_PATH}/accessPolicies/${ACCESS_POLICY_NAME}`;
export const EVENT_SOURCE_PATH = `${ENVIRONMENT_PATH}/eventSources/${EVENT_SOURCE_NAME}`;
export const REFERENCE_DATA_SET_PATH = `${ENVIRONMENT_PATH}/referenceDataSets/${REFERENCE_DATA_SET_NAME}`;

export const ENVIRONMENT: EnvironmentResource = {
  id: ENVIRONMENT_PATH,
  name: ENV_NAME,
  type: "Microsoft.TimeSeriesInsights/Environments",
  location: "westus",
  tags: { purpose: "test" },
  sku: { name: "S1", capacity: 1 },
  properties: {
    dataRetentionTime: "P31D",
    creationTime: "2017-04-18T19:20:33.2288820Z",
    provisioningState: "Succeeded",
    dataAccessFqdn: "00000000-0000-0000-0000-000000000000.env.westus.timeseriesinsights.azure.com",
    dataAccessId: "00000000-0000-0000-0000-000000000000",
    partitionKeyProperties: [{ name: "DeviceId1", type: "String" }],
    storageLimitExceededBehavior: "PurgeOldData",
    status: {
      ingress: {
        state: "Running",
        stateDetails: { code: "IngressRunning", message: "Ingress is running" },
      },
    },
  },
};

export const ENVIRONMENT_LIST: EnvironmentListResponse = { value: [ENVIRONMENT] };

export const ACCESS_POLICY_LIST: AccessPolicyListResponse = {
  value: [
    {
      id: ACCESS_POLICY_PATH,
      name: ACCESS_POLICY_NAME,
      type: "Microsoft.TimeSeriesInsights/Environments/AccessPolicies",
      properties: { description: "some description", principalObjectId: "aGuid", roles: ["Reader"] },
    },
  ],
};

export const EVENT_SOURCE_LIST: EventSourceListResponse = {
  value: [
    {
      id: EVENT_SOURCE_PATH,
      name: EVENT_SOURCE_NAME,
      type: "Microsoft.TimeSeriesInsights/Environments/EventSources",
      location: "westus",
      kind: "Microsoft.EventHub",
      tags: {},
    },
  ],
};

export const REFERENCE_DATA_SET_LIST: ReferenceDataSetListResponse = {
  value: [
    {
      id: REFERENCE_DATA_SET_PATH,
      name: REFERENCE_DATA_SET_NAME,
      type: "Microsoft.TimeSeriesInsights/Environments/ReferenceDataSets",
      location: "westus",
      tags: {},
      properties: {
        keyProperties: [
          { name: "DeviceId1", type: "String" },
          { name: "DeviceFloor", type: "Double" },
        ],
        provisioningState: "Succeeded",
        creationTime: "2017-04-18T19:20:33.2288820Z",
      },
    },
  ],
};

export const OPERATION_LIST: OperationListResult = {
  value: [
    {
      name: "Microsoft.TimeSeriesInsights/environments/read",
      display: {
        provider: "Microsoft Time Series Insights",
        resource: "Environment",
        operation: "Read Environment",
        description: "Get the properties of an environment.",
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.TimeSeriesInsights/operations?page=2",
};
