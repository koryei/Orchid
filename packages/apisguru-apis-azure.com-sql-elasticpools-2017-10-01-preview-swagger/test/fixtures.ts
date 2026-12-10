import type {
  ElasticPool,
  ElasticPoolListResult,
  ElasticPoolUpdate,
} from "../src/client";

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "sqlcrudtest-2369";
export const SERVER_NAME = "sqlcrudtest-8069";
export const POOL_NAME = "sqlcrudtest-8102";
export const LOCATION = "Japan East";

export const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
export const POOL_TEMPLATE = `${SERVER_TEMPLATE}/elasticPools/{elasticPoolName}`;

export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;
export const POOL_PATH = `${SERVER_PATH}/elasticPools/${POOL_NAME}`;

export const POOL: ElasticPool = {
  id: POOL_PATH,
  location: LOCATION,
  name: POOL_NAME,
  type: "Microsoft.Sql/servers/elasticPools",
  sku: { capacity: 2, name: "GP_Gen4_2", tier: "GeneralPurpose" },
  properties: {
    creationDate: "2017-10-10T01:25:25.033Z",
    licenseType: "LicenseIncluded",
    maxSizeBytes: 5242880000,
    perDatabaseSettings: { maxCapacity: 1, minCapacity: 0.25 },
    state: "Ready",
    zoneRedundant: true,
  },
};

export const POOL_LIST: ElasticPoolListResult = {
  value: [POOL],
  nextLink: "https://management.azure.com/next-page",
};

export const POOL_UPDATE: ElasticPoolUpdate = {
  sku: { capacity: 2, name: "BC_Gen4_2", tier: "BusinessCritical" },
  tags: { purpose: "test" },
  properties: { maxSizeBytes: 102400, licenseType: "BasePrice" },
};

export const POOL_CREATE: ElasticPool = {
  location: LOCATION,
  sku: { name: "StandardPool", tier: "Standard", capacity: 100 },
  properties: {
    maxSizeBytes: 102400,
    perDatabaseSettings: { maxCapacity: 100, minCapacity: 0 },
  },
};
