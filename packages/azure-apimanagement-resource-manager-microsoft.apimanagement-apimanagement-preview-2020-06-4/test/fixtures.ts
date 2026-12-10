import type { ApiManagementSkusResult } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SKUS_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus";

export const SKUS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.ApiManagement/skus`;

export const SKUS: ApiManagementSkusResult = {
  value: [
    {
      resourceType: "service",
      name: "Developer",
      tier: "Developer",
      size: "Developer",
      family: "Developer",
      kind: "apiManagement",
      capacity: { minimum: 1, maximum: 1, default: 1, scaleType: "None" },
      locations: ["West US", "East US"],
      locationInfo: [{ location: "West US", zones: ["1"], zoneDetails: [] }],
      apiVersions: ["2020-06-01-preview"],
      costs: [{ meterID: "sku-meter", quantity: 1, extendedUnit: "1/hour" }],
      capabilities: [{ name: "VirtualNetworks", value: "false" }],
      restrictions: [],
    },
    {
      resourceType: "service",
      name: "Premium",
      tier: "Premium",
      size: "Premium",
      family: "Premium",
      kind: "apiManagement",
      capacity: { minimum: 1, maximum: 12, default: 1, scaleType: "Manual" },
      locations: ["West US", "East US", "North Europe"],
      locationInfo: [{ location: "East US", zones: ["1", "2", "3"], zoneDetails: [] }],
      apiVersions: ["2020-06-01-preview"],
      costs: [{ meterID: "sku-meter-premium", quantity: 4, extendedUnit: "1/hour" }],
      capabilities: [{ name: "VirtualNetworks", value: "true" }],
      restrictions: [
        {
          type: "Location",
          values: ["West US"],
          restrictionInfo: { locations: ["West US"], zones: [] },
          reasonCode: "NotAvailableForSubscription",
        },
      ],
    },
  ],
  nextLink: "https://management.azure.com/subscriptions/sub/providers/Microsoft.ApiManagement/skus?page=2",
};
