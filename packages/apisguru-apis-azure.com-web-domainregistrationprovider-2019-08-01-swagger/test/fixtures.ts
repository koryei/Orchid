import type { CsmOperationCollection } from "../src/client";

export const OPERATIONS_TEMPLATE = "/providers/Microsoft.DomainRegistration/operations";

export const OPERATIONS: CsmOperationCollection = {
  value: [
    {
      display: {
        description: "Get the list of domains",
        operation: "Get Domains",
        provider: "Microsoft Domains",
        resource: "Domain",
      },
      name: "Microsoft.DomainRegistration/domains/Read",
      origin: "user,system",
    },
    {
      display: {
        description: "Check if a domain is available for purchase",
        operation: "Check Domain Availability",
        provider: "Microsoft Domains",
        resource: "Domain Availability Result",
      },
      name: "Microsoft.DomainRegistration/checkDomainAvailability/Action",
      origin: "user,system",
      properties: {
        serviceSpecification: {
          metricSpecifications: [
            {
              aggregationType: "Total",
              availabilities: [{ blobDuration: "P1D", timeGrain: "PT1M" }],
              category: "Domain",
              dimensions: [{ displayName: "Operation", internalName: "operation", name: "operation" }],
              displayName: "Domain Operations",
              fillGapWithZero: true,
              name: "DomainOperations",
              supportedTimeGrainTypes: ["PT1M", "PT5M"],
              supportsInstanceLevelAggregation: false,
              unit: "Count",
            },
          ],
          logSpecifications: [{ blobDuration: "P1D", displayName: "Domain Log", name: "DomainLog" }],
        },
      },
    },
  ],
  nextLink: "https://management.azure.com/providers/Microsoft.DomainRegistration/operations?page=2",
};

export const ERROR_BODY = {
  error: {
    code: "NotFound",
    message: "The resource provider was not found",
  },
} as const;
