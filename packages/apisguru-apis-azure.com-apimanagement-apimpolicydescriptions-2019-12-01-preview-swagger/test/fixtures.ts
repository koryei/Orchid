import type { PolicyDescriptionCollection, PolicyDescriptionContract } from "../src/client";

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";

export const DESCRIPTIONS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/policyDescriptions`;

export const DESCRIPTIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyDescriptions";

export const BASE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const BASIC_DESCRIPTION: PolicyDescriptionContract = {
  id: `${DESCRIPTIONS_PATH}/authentication-basic`,
  name: "authentication-basic",
  type: "Microsoft.ApiManagement/service/policyDescriptions",
  properties: {
    description:
      "Authenticate with the backend service using Basic authentication. Use in the inbound section at API scope.",
    scope: 268435471,
  },
};

export const CERT_DESCRIPTION: PolicyDescriptionContract = {
  id: `${DESCRIPTIONS_PATH}/authentication-certificate`,
  name: "authentication-certificate",
  type: "Microsoft.ApiManagement/service/policyDescriptions",
  properties: {
    description:
      "Authenticate with the backend service using a client certificate. Use in the inbound section at API scope.",
    scope: 268435471,
  },
};

export const DESCRIPTIONS: PolicyDescriptionCollection = {
  count: 2,
  value: [BASIC_DESCRIPTION, CERT_DESCRIPTION],
};

export const EMPTY_DESCRIPTIONS: PolicyDescriptionCollection = { count: 0, value: [] };
