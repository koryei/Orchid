import type {
  Cluster,
  ClusterCodeVersionsListResult,
  ClusterListResult,
  OperationListResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const CLUSTER_NAME = "myCluster";
export const LOCATION = "eastus";
export const CLUSTER_VERSION = "6.1.480.9494";
export const ENVIRONMENT = "Windows" as const;
export const MANAGEMENT_ENDPOINT = "https://myCluster.eastus.cloudapp.azure.com:19080";

export const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER_NAME}`;

export const CLUSTER: Cluster = {
  id: CLUSTER_PATH,
  name: CLUSTER_NAME,
  type: "Microsoft.ServiceFabric/clusters",
  location: LOCATION,
  etag: 'W/"636462502169240745"',
  tags: { purpose: "test" },
  properties: {
    managementEndpoint: MANAGEMENT_ENDPOINT,
    provisioningState: "Succeeded",
    reliabilityLevel: "Silver",
    upgradeMode: "Manual",
    vmImage: "Windows",
    nodeTypes: [
      {
        name: "nt1vm",
        isPrimary: true,
        vmInstanceCount: 5,
        clientConnectionEndpointPort: 19000,
        httpGatewayEndpointPort: 19007,
        durabilityLevel: "Bronze",
        applicationPorts: { startPort: 20000, endPort: 30000 },
        ephemeralPorts: { startPort: 49000, endPort: 64000 },
      },
    ],
  },
};

export const CLUSTER_LIST: ClusterListResult = { nextLink: "", value: [CLUSTER] };

export const CLUSTER_VERSION_LIST: ClusterCodeVersionsListResult = {
  value: [
    {
      id: `/subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions/${CLUSTER_VERSION}`,
      name: CLUSTER_VERSION,
      type: "Microsoft.ServiceFabric/locations/environments/clusterVersions",
      properties: {
        codeVersion: CLUSTER_VERSION,
        environment: "Windows",
        supportExpiryUtc: "2018-06-15T23:59:59.9999999",
      },
    },
  ],
};

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.ServiceFabric/clusters/read",
      origin: "user",
      display: {
        provider: "Microsoft ServiceFabric",
        resource: "clusters",
        operation: "Read Cluster",
        description: "Read Cluster",
      },
    },
  ],
  nextLink: "",
};
