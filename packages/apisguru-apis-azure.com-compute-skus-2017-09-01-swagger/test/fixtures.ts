import type { ResourceSkusResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const FILTER = "location eq 'westus'";

export const SKUS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Compute/skus`;

export const SKU_RESULT: ResourceSkusResult = {
  value: [
    {
      name: "Standard_A0",
      resourceType: "virtualMachines",
      size: "A0",
      tier: "Standard",
      family: "standardA0_A7Family",
      kind: "Compute",
      locations: ["westus"],
      apiVersions: ["2017-09-01"],
      locationInfo: [{ location: "westus", zones: ["westus-AZ01"] }],
      capabilities: [
        { name: "vCPUs", value: "1" },
        { name: "MemoryGB", value: "0.75" },
      ],
      capacity: { minimum: 1, maximum: 8, default: 1, scaleType: "Manual" },
      costs: [{ meterID: "meter-1", quantity: 1, extendedUnit: "1 Hour" }],
      restrictions: [],
    },
  ],
};

export const SKU_PAGE_TWO: ResourceSkusResult = {
  value: [
    {
      name: "Standard_A1",
      resourceType: "virtualMachines",
      size: "A1",
      tier: "Standard",
      locations: ["westus"],
    },
  ],
  nextLink: `https://management.azure.com${SKUS_PATH}?api-version=2017-09-01&$skiptoken=page2`,
};
