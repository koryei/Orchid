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
      kind: "ApiManagement",
      capacity: { minimum: 1, maximum: 1, default: 1, scaleType: "None" },
      locations: ["West US", "East US"],
      locationInfo: [{ location: "West US", zones: ["1"], zoneDetails: [{ name: ["1"] }] }],
      apiVersions: ["2022-09-01-preview"],
      costs: [{ meterID: "meter-1", quantity: 1, extendedUnit: "1/hour" }],
      capabilities: [{ name: "VirtualNetworks", value: "false" }],
      restrictions: [
        {
          type: "Location",
          values: ["Brazil South"],
          restrictionInfo: { locations: ["Brazil South"], zones: [] },
          reasonCode: "NotAvailableForSubscription",
        },
      ],
    },
    {
      resourceType: "service",
      name: "Premium",
      tier: "Premium",
      size: "Premium",
      family: "Premium",
      kind: "ApiManagement",
      capacity: { minimum: 1, maximum: 12, default: 1, scaleType: "Automatic" },
      locations: ["West US", "East US"],
      apiVersions: ["2022-09-01-preview"],
    },
  ],
  nextLink: "https://management.azure.com/subscriptions/next-page",
};
