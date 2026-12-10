export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RESOURCE_GROUP = "resRg";
export const CLUSTER_NAME = "myCluster";
export const LOCATION = "westus";
export const CLUSTER_VERSION = "5.6.210.9494";
export const ENVIRONMENT = "Windows";

export const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ServiceFabric/clusters/${CLUSTER_NAME}`;

export const CLUSTER = {
  id: `${CLUSTER_PATH}`,
  location: "southcentralus",
  name: CLUSTER_NAME,
  properties: {
    availableClusterVersions: [{ codeVersion: CLUSTER_VERSION, environment: "Windows" }],
    clusterEndpoint: "https://myCluster.southcentralus.cloudapp.azure.com:19080",
    clusterId: "1a1acec2-8d75-424a-81af-2fb83dd1cac8",
    clusterState: "Ready",
    diagnosticsStorageAccountConfig: {
      blobEndpoint: "https://3nrb4ixoj6ogq2.blob.core.windows.net/",
      protectedAccountKeyName: "StorageAccountKey1",
      queueEndpoint: "https://3nrb4ixoj6ogq2.queue.core.windows.net/",
      storageAccountName: "3nrb4ixoj6ogq2",
      tableEndpoint: "https://3nrb4ixoj6ogq2.table.core.windows.net/",
    },
    fabricSettings: [],
    managementEndpoint: "https://myCluster.southcentralus.cloudapp.azure.com:19080",
    nodeTypes: [
      {
        clientConnectionEndpointPort: 19000,
        durabilityLevel: "Bronze",
        httpGatewayEndpointPort: 19080,
        isPrimary: true,
        name: "nt1vm",
        vmInstanceCount: 5,
      },
    ],
    provisioningState: "Succeeded",
    reliabilityLevel: "Silver",
    upgradeMode: "Automatic",
    vmImage: "Windows",
  },
  tags: { clusterName: CLUSTER_NAME, resourceType: "Service Fabric" },
  type: "Microsoft.ServiceFabric/clusters",
} as const;

export const CLUSTER_LIST = { value: [CLUSTER] } as const;

export const OPERATIONS = {
  value: [
    {
      display: {
        description: "Get cluster resource",
        operation: "Clusters_Get",
        provider: "Microsoft.ServiceFabric",
        resource: "clusters",
      },
      name: "Microsoft.ServiceFabric/clusters/read",
      origin: "user,system",
    },
  ],
} as const;

export const VERSIONS_LIST = {
  value: [
    {
      id: `subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions/${CLUSTER_VERSION}`,
      name: CLUSTER_VERSION,
      properties: {
        codeVersion: CLUSTER_VERSION,
        environment: "Windows",
        supportExpiryUtc: "9999-12-31T23:59:59.9999999",
      },
      type: "Microsoft.ServiceFabric/locations/environments/clusterVersions",
    },
  ],
} as const;

export const VERSION_DETAIL = {
  id: `subscriptions/${SUB_ID}/providers/Microsoft.ServiceFabric/locations/${LOCATION}/environments/Windows/clusterVersions/${CLUSTER_VERSION}`,
  name: CLUSTER_VERSION,
  properties: {
    codeVersion: CLUSTER_VERSION,
    environment: "Windows",
    supportExpiryUtc: "9999-12-31T23:59:59.9999999",
  },
  type: "Microsoft.ServiceFabric/locations/environments/clusterVersions",
} as const;
