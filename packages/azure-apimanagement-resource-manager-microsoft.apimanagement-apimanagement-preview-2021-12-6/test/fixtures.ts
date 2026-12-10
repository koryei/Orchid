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
      capacity: { minimum: 1, maximum: 1, default: 1, scaleType: "Manual" },
      locations: ["West US", "East US"],
      locationInfo: [
        {
          location: "West US",
          zones: ["1"],
          zoneDetails: [{ name: ["1"], capabilities: [{ name: "VIP", value: "1" }] }],
        },
      ],
      apiVersions: ["2021-12-01-preview"],
      costs: [{ meterID: "meter-1", quantity: 1, extendedUnit: "1/hour" }],
      capabilities: [{ name: "Support", value: "Included" }],
      restrictions: [
        {
          type: "Location",
          values: ["East US"],
          restrictionInfo: { locations: ["East US"], zones: ["2"] },
          reasonCode: "NotAvailableForSubscription",
        },
      ],
    },
  ],
  nextLink: "https://management.azure.com/subscriptions/next?api-version=2021-12-01-preview",
};
