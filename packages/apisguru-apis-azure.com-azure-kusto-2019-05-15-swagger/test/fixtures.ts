import type {
  CheckNameResult,
  Cluster,
  ClusterListResult,
  Database,
  DatabaseListResult,
  DatabasePrincipalList,
  DataConnectionListResult,
  DataConnectionValidationListResult,
  ListResourceSkusResult,
  OperationListResult,
  SkuDescriptionList,
} from "../src/client";

export const SUB_ID = "12345678-1234-1234-1234-123456789098";
export const RG = "kustorptest";
export const CLUSTER_NAME = "kustoclusterrptest4";
export const DATABASE_NAME = "KustoDatabase8";
export const DATA_CONNECTION_NAME = "DataConnections8";
export const LOCATION = "West US";
export const API_VERSION = "2019-05-15";

export const SUB_CLUSTERS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Kusto/clusters`;
export const SUB_SKUS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Kusto/skus`;
export const GROUP_CLUSTERS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Kusto/clusters`;
export const CLUSTER_PATH = `${GROUP_CLUSTERS_PATH}/${CLUSTER_NAME}`;
export const DATABASE_PATH = `${CLUSTER_PATH}/databases/${DATABASE_NAME}`;
export const DATA_CONNECTION_PATH = `${DATABASE_PATH}/dataConnections/${DATA_CONNECTION_NAME}`;

export const CLUSTER_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  clusterName: CLUSTER_NAME,
} as const;

export const DATABASE_PARAMS = { ...CLUSTER_PARAMS, databaseName: DATABASE_NAME } as const;

export const DATA_CONNECTION_PARAMS = {
  ...DATABASE_PARAMS,
  dataConnectionName: DATA_CONNECTION_NAME,
} as const;

export const CLUSTER: Cluster = {
  id: CLUSTER_PATH,
  location: "westus",
  name: CLUSTER_NAME,
  properties: {
    provisioningState: "Succeeded",
    state: "Running",
    uri: `https://${CLUSTER_NAME}.westus.kusto.windows.net`,
  },
  sku: { capacity: 2, name: "Standard_L8s", tier: "Standard" },
  type: "Microsoft.Kusto/Clusters",
};

export const CLUSTERS: ClusterListResult = { value: [CLUSTER] };

export const DATABASE: Database = {
  id: DATABASE_PATH,
  location: "westus",
  name: `${CLUSTER_NAME}/${DATABASE_NAME}`,
  properties: { provisioningState: "Succeeded", softDeletePeriod: "P1D" },
  type: "Microsoft.Kusto/clusters/databases",
};

export const DATABASES: DatabaseListResult = { value: [DATABASE] };

export const DATA_CONNECTIONS: DataConnectionListResult = {
  value: [{ id: DATA_CONNECTION_PATH, kind: "EventHub", name: DATA_CONNECTION_NAME }],
};

export const DATA_CONNECTION_VALIDATION: DataConnectionValidationListResult = {
  value: [{ errorMessage: "event hub namespace does not exist" }],
};

export const PRINCIPALS: DatabasePrincipalList = {
  value: [
    { name: "Some User", role: "Admin", type: "User", email: "user@microsoft.com" },
    { name: "SomeApp", role: "Admin", type: "App", appId: "some_guid_app_id" },
  ],
};

export const NAME_AVAILABILITY: CheckNameResult = {
  name: "kuskusprod",
  nameAvailable: false,
  message: "Name is already taken. Please specify a different name",
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.Kusto/clusters/read",
      display: { provider: "Microsoft.Kusto", resource: "clusters", operation: "read" },
    },
  ],
};

export const SKU_DESCRIPTIONS: SkuDescriptionList = {
  value: [{ name: "Standard_D13_v2", tier: "Standard", locations: ["West US", "West Europe"] }],
};

export const RESOURCE_SKUS: ListResourceSkusResult = {
  value: [
    {
      resourceType: "clusters",
      sku: { name: "Standard_D13_v2", tier: "Standard" },
      capacity: { default: 2, maximum: 100, minimum: 2, scaleType: "automatic" },
    },
  ],
};

export const CLUSTER_BODY = {
  location: "westus",
  sku: { name: "Standard_L8s", tier: "Standard", capacity: 2 },
};

export const UPDATE_BODY = {
  location: "westus",
  sku: { name: "Standard_L8s", tier: "Standard", capacity: 4 },
  tags: { key: "value" },
};
