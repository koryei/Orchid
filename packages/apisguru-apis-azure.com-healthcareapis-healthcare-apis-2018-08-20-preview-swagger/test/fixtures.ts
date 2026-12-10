import type {
  OperationListResult,
  OperationResultsDescription,
  ServicesDescription,
  ServicesDescriptionListResult,
  ServicesNameAvailabilityInfo,
} from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "TestRG";
export const RESOURCE_NAME = "service1";
export const LOCATION = "westus";
export const OPERATION_RESULT_ID = "exampleid";
export const OBJECT_ID = "c487e7d1-3210-41a3-8ccc-e9372b78da47";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.HealthcareApis/services/${RESOURCE_NAME}`;

export const SERVICE: ServicesDescription = {
  id: SERVICE_PATH,
  name: RESOURCE_NAME,
  type: "Microsoft.HealthcareApis/services",
  kind: "fhir",
  location: LOCATION,
  etag: "etagvalue",
  tags: { purpose: "test" },
  properties: {
    accessPolicies: [{ objectId: OBJECT_ID }],
    authenticationConfiguration: {
      audience: "https://azurehealthcareapis.com",
      authority: "https://login.microsoftonline.com/abfde7b2-df0f-47e6-aabf-2462b07508dc",
      smartProxyEnabled: true,
    },
    corsConfiguration: {
      allowCredentials: false,
      headers: ["*"],
      maxAge: 1440,
      methods: ["DELETE", "GET", "OPTIONS", "PATCH", "POST", "PUT"],
      origins: ["*"],
    },
    cosmosDbConfiguration: { offerThroughput: 1000 },
    provisioningState: "Succeeded",
  },
};

export const SERVICE_LIST: ServicesDescriptionListResult = {
  nextLink:
    "https://host/subscriptions/subid/providers/Microsoft.HealthcareApis/services?api-version=2018-08-20-preview&%24skipToken=e30%3d",
  value: [SERVICE],
};

export const NAME_AVAILABILITY: ServicesNameAvailabilityInfo = {
  nameAvailable: false,
  reason: "AlreadyExists",
  message: "The service name is already taken.",
};

export const OPERATION_RESULT: OperationResultsDescription = {
  id: "/subscriptions/subid/providers/Microsoft.HealthcareApis/locations/westus/operationresults/exampleid",
  name: "Microsoft.HealthcareApis/services/write",
  status: "Succeeded",
  startTime: "2024-01-01T00:00:00Z",
};

export const OPERATION_LIST: OperationListResult = {
  value: [
    {
      name: "Microsoft.HealthcareApis/services/read",
      origin: "user,system",
      display: { provider: "Microsoft.HealthcareApis", resource: "services", operation: "read" },
    },
  ],
};
