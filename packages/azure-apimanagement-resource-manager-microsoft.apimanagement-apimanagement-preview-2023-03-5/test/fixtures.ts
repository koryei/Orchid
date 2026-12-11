import type { ApiManagementSku, ApiManagementSkusResult } from "../src/client";

export const SUB_ID = "00000000-0000-0000-0000-000000000000";

export const SKUS_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus";
export const SKUS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/skus`;

export const SKU: ApiManagementSku = {
  resourceType: "service",
  name: "Developer",
  tier: "Developer",
  size: "Developer",
  family: "Developer",
  kind: "ApiManagement",
  capacity: { minimum: 1, maximum: 1, default: 1, scaleType: "None" },
  locations: ["eastus"],
  locationInfo: [
    { location: "eastus", zones: ["1"], zoneDetails: [{ name: ["1"], capabilities: [{ name: "zones", value: "1" }] }] },
  ],
  apiVersions: ["2023-03-01-preview"],
  costs: [{ meterID: "meter-1", quantity: 1, extendedUnit: "1/hour" }],
  capabilities: [{ name: "virtualNetwork", value: "false" }],
  restrictions: [
    {
      type: "Location",
      values: ["westus"],
      restrictionInfo: { locations: ["westus"], zones: [] },
      reasonCode: "NotAvailableForSubscription",
    },
  ],
};

export const PREMIUM_SKU: ApiManagementSku = {
  ...SKU,
  name: "Premium",
  tier: "Premium",
  size: "Premium",
  family: "Premium",
};

export const SKUS_PAGE: ApiManagementSkusResult = {
  value: [SKU, PREMIUM_SKU],
  nextLink: `https://management.azure.com${SKUS_PATH}?api-version=2023-03-01-preview&$skiptoken=page2`,
};

export const SKUS_PAGE_2: ApiManagementSkusResult = {
  value: [{ ...SKU, name: "Standard", tier: "Standard" }],
};
