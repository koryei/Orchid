import type { CapabilitiesResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const LOCATION = "westus";

export const CAPABILITIES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.HDInsight/locations/${LOCATION}/capabilities`;

export const CAPABILITIES: CapabilitiesResult = {
  features: ["cluster_create", "cluster_resize"],
  quota: {
    regionalQuotas: [
      { cores_available: 200, cores_used: 40, region_name: "westus" },
      { cores_available: 100, cores_used: 0, region_name: "eastus" },
    ],
  },
  regions: {
    westus: { available: ["westus", "eastus"] },
  },
  versions: {
    default: {
      available: [
        {
          componentVersions: { Hadoop: "2.7.3", Spark: "2.1.0" },
          displayName: "HDInsight 3.6",
          friendlyName: "Version 3.6",
          isDefault: "true",
        },
      ],
    },
  },
  vmSize_filters: [
    {
      ClusterFlavors: ["Hadoop", "Spark"],
      ClusterVersions: ["3.6"],
      FilterMode: "Default",
      NodeTypes: ["HeadNode"],
      Regions: ["westus"],
      vmsizes: ["Standard_D3_V2"],
    },
  ],
  vmSizes: {
    westus: { available: ["Standard_D3_V2", "Standard_A4_V2"] },
  },
};
