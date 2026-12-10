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
      locations: ["West US"],
      locationInfo: [{ location: "West US", zones: ["1"], zoneDetails: [] }],
      apiVersions: ["2021-01-01-preview"],
      costs: [{ meterID: "sku-meter", quantity: 1, extendedUnit: "1/hour" }],
      capabilities: [{ name: "VirtualNetworks", value: "false" }],
      restrictions: [
        {
          type: "Location",
          values: ["East US"],
          restrictionInfo: { locations: ["East US"], zones: [] },
          reasonCode: "NotAvailableForSubscription",
        },
      ],
    },
  ],
  nextLink: "https://management.azure.com/subscriptions/d18d258f-bdba-4de1-8b51-e79d6c181d5e/providers/Microsoft.ApiManagement/skus?api-version=2021-01-01-preview&$skiptoken=next",
};

export const SUBSCRIPTION_PARAMS = { subscriptionId: SUB_ID } as const;
