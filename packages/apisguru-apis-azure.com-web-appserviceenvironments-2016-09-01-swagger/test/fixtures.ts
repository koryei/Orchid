import type {
  AddressResponse,
  HostingEnvironmentCollection,
  HostingEnvironmentDiagnostics,
  HostingEnvironmentResource,
  MetricCollection,
  MetricDefinition,
  Operation,
  ResourceMetricDefinitionCollection,
  SkuInfoCollection,
  StampCapacityCollection,
  UsageCollection,
  WorkerPoolCollection,
  WorkerPoolResource,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const ENVIRONMENT_NAME = "ase-test";
export const WORKER_POOL = "default";
export const INSTANCE = "10.0.0.4";
export const DIAGNOSTICS_NAME = "insights";

export const ENVIRONMENT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/hostingEnvironments/${ENVIRONMENT_NAME}`;
export const SUBSCRIPTION_ENVIRONMENTS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Web/hostingEnvironments`;
export const RESOURCE_GROUP_ENVIRONMENTS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/hostingEnvironments`;
export const WORKER_POOL_PATH = `${ENVIRONMENT_PATH}/workerPools/${WORKER_POOL}`;

export const ENVIRONMENT: HostingEnvironmentResource = {
  id: ENVIRONMENT_PATH,
  name: ENVIRONMENT_NAME,
  type: "Microsoft.Web/hostingEnvironments",
  location: "westus",
  tags: { purpose: "test" },
  properties: {
    name: ENVIRONMENT_NAME,
    location: "westus",
    dnsSuffix: "ase-test.appserviceenvironment.net",
    provisioningState: "Succeeded",
    status: "Ready",
    workerPools: [{ workerSize: "Medium", workerCount: 2, workerSizeId: 1, computeMode: "Dedicated" }],
  },
};

export const ENVIRONMENT_LIST: HostingEnvironmentCollection = {
  value: [ENVIRONMENT],
  nextLink: "https://management.azure.com/next",
};

export const WORKER_POOL_RESOURCE: WorkerPoolResource = {
  id: WORKER_POOL_PATH,
  name: WORKER_POOL,
  type: "Microsoft.Web/hostingEnvironments/workerPools",
  properties: { workerSize: "Medium", workerCount: 2, workerSizeId: 1, computeMode: "Dedicated" },
  sku: { name: "I1", tier: "Isolated", capacity: 2 },
};

export const WORKER_POOL_LIST: WorkerPoolCollection = { value: [WORKER_POOL_RESOURCE] };

export const CAPACITIES: StampCapacityCollection = {
  value: [{ name: "Medium", workerSize: "Medium", totalCapacity: 4, availableCapacity: 2, unit: "Cores" }],
};

export const ADDRESS_RESPONSE: AddressResponse = {
  serviceIpAddress: "13.0.0.1",
  internalIpAddress: "10.0.0.1",
  outboundIpAddresses: ["13.0.0.2"],
  vipMappings: [{ virtualIP: "13.0.0.1", internalHttpPort: 80, internalHttpsPort: 443, inUse: true }],
};

export const DIAGNOSTICS: HostingEnvironmentDiagnostics[] = [
  { name: DIAGNOSTICS_NAME, diagnosicsOutput: "all good" },
];

export const METRIC_DEFINITION: MetricDefinition = {
  id: `${ENVIRONMENT_PATH}/metricdefinitions/CpuPercentage`,
  name: "CpuPercentage",
  properties: {
    displayName: "CPU Percentage",
    name: "CpuPercentage",
    unit: "Percent",
    primaryAggregationType: "Average",
    metricAvailabilities: [{ timeGrain: "PT1M", retention: "P1D" }],
  },
};

export const METRICS: MetricCollection = {
  value: [
    {
      id: `${ENVIRONMENT_PATH}/metrics/CpuPercentage`,
      name: { value: "CpuPercentage", localizedValue: "CPU Percentage" },
      unit: "Percent",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
      timeGrain: "PT1M",
      metricValues: [
        { average: 12.5, count: 1, maximum: 20, minimum: 5, total: 12.5, timestamp: "2024-01-01T00:01:00Z" },
      ],
    },
  ],
  nextLink: "https://management.azure.com/next",
};

export const RESOURCE_METRIC_DEFINITIONS: ResourceMetricDefinitionCollection = {
  value: [
    {
      id: `${ENVIRONMENT_PATH}/metricdefinitions/CpuPercentage`,
      name: "CpuPercentage",
      properties: { name: { value: "CpuPercentage" }, unit: "Percent", primaryAggregationType: "Average" },
    },
  ],
};

export const SKUS: SkuInfoCollection = {
  value: [{ resourceType: "hostingEnvironments", sku: { name: "I1", tier: "Isolated", capacity: 2 } }],
};

export const USAGES: UsageCollection = {
  value: [
    {
      id: `${ENVIRONMENT_PATH}/usages/Cores`,
      name: "Cores",
      properties: { name: "Cores", unit: "Cores", currentValue: 2, limit: 10 },
    },
  ],
};

export const OPERATIONS: Operation[] = [
  { id: "op-1", name: "Microsoft.Web/hostingEnvironments/write", status: "Succeeded" },
];
