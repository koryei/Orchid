import type { Cluster, ClusterListResult } from "../src/client";

export const SUB_ID = "594038b5-1093-476e-a366-482775671c11";
export const RG = "calbot-rg";
export const CLUSTER_NAME = "TestResourceLock";
export const OTHER_CLUSTER = "SouthUKWS";

export const SUB_CLUSTERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/clusters";
export const RG_CLUSTERS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/clusters";
export const CLUSTER_TEMPLATE = `${RG_CLUSTERS_TEMPLATE}/{clusterName}`;

export const SUB_CLUSTERS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.OperationalInsights/clusters`;
export const RG_CLUSTERS_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RG}/providers/Microsoft.OperationalInsights/clusters`;
export const CLUSTER_PATH = `${RG_CLUSTERS_PATH}/${CLUSTER_NAME}`;

export const CLUSTER: Cluster = {
  id: CLUSTER_PATH,
  identity: {
    principalId: "356d057d-cba5-44dd-8a30-b2e547bc416b",
    tenantId: "72f988bf-86f1-41af-91ab-2d7cd011db47",
    type: "SystemAssigned",
  },
  location: "eastus",
  name: CLUSTER_NAME,
  properties: {
    clusterId: "5b02755b-5bf4-430c-9487-45502a2a7e62",
    encryptionKeyUri: "https://aztest2170.vault.azure.net/certificates/aztest2170cert/654ft6c4e63845cbb50fd6fg51540429",
    provisioningState: "Succeeded",
  },
  type: "Microsoft.OperationalInsights/clusters",
};

export const SECOND_CLUSTER: Cluster = {
  ...CLUSTER,
  id: `${RG_CLUSTERS_PATH}/${OTHER_CLUSTER}`,
  location: "East US",
  name: OTHER_CLUSTER,
};

export const CLUSTER_LIST: ClusterListResult = {
  nextLink: "https://management.azure.com/next",
  value: [CLUSTER, SECOND_CLUSTER],
};

export const CLUSTER_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  clusterName: CLUSTER_NAME,
} as const;

export const CREATE_BODY: Cluster = {
  identity: { type: "SystemAssigned" },
  location: "australiasoutheast",
  properties: {
    encryptionKeyUri: "https://aztest2170.vault.azure.net/certificates/aztest2170cert/654ft6c4e63845cbb50fd6fg51540429",
  },
  tags: { tag1: "val1" },
};

export const PATCH_BODY = {
  properties: {
    encryptionKeyUri: "https://aztest2170.vault.azure.net/certificates/aztest2170cert/654ft6c4e63845cbb50fd6fg51540429",
  },
  tags: { tag1: "val1" },
};
