import type {
  CheckCapacityNameAvailabilityResult,
  DedicatedCapacities,
  DedicatedCapacity,
  OperationListResult,
  SkuEnumerationForExistingResourceResult,
  SkuEnumerationForNewResourceResult,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RG = "TestRG";
export const CAPACITY_NAME = "azsdktest";
export const LOCATION = "West US";

export const CAPACITY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.PowerBIDedicated/capacities/${CAPACITY_NAME}`;
export const OPERATIONS_PATH = "/providers/Microsoft.PowerBIDedicated/operations";
export const RG_CAPACITIES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.PowerBIDedicated/capacities`;
export const SUB_CAPACITIES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.PowerBIDedicated/capacities`;
export const SUB_SKUS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.PowerBIDedicated/skus`;
export const LOCATION_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.PowerBIDedicated/locations/${encodeURIComponent(LOCATION)}`;

export const CAPACITY: DedicatedCapacity = {
  id: CAPACITY_PATH,
  location: LOCATION,
  name: CAPACITY_NAME,
  properties: {
    administration: { members: ["azsdktest@microsoft.com"] },
    provisioningState: "Succeeded",
    state: "Succeeded",
  },
  sku: { name: "A1", tier: "PBIE_Azure" },
  tags: { testKey: "testValue" },
  type: "Microsoft.PowerBIDedicated/capacities",
};

export const CAPACITIES: DedicatedCapacities = { value: [CAPACITY] };

export const OPERATIONS: OperationListResult = {
  value: [
    {
      name: "Microsoft.PowerBIDedicated/capacities/read",
      display: { operation: "Read", provider: "Microsoft Power BI Dedicated", resource: "capacities" },
    },
  ],
};

export const NAME_AVAILABILITY: CheckCapacityNameAvailabilityResult = {
  nameAvailable: false,
  message: "Capacity name is already taken.",
  reason: "AlreadyExists",
};

export const SKUS_NEW: SkuEnumerationForNewResourceResult = {
  value: [{ name: "A1" }, { name: "A2" }, { name: "A3" }],
};

export const SKUS_EXISTING: SkuEnumerationForExistingResourceResult = {
  value: [{ sku: { name: "A2", tier: "PBIE_Azure" } }, { sku: { name: "A3", tier: "PBIE_Azure" } }],
};

export const CAPACITY_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  dedicatedCapacityName: CAPACITY_NAME,
} as const;

export const UPDATE_BODY = {
  sku: { name: "A1", tier: "PBIE_Azure" as const },
  tags: { testKey: "testValue" },
  properties: { administration: { members: ["azsdktest2@microsoft.com"] } },
};
