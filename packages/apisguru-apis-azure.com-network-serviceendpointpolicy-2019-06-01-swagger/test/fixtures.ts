/** Shared constants and canned payloads for the SDK/MCP test suites. */

export const SUB_ID = "subid";
export const RESOURCE_GROUP = "rg1";
export const POLICY_NAME = "testPolicy";
export const DEFINITION_NAME = "testDefinition";

export const SUBSCRIPTION_POLICIES_PATH =
  `/subscriptions/${SUB_ID}/providers/Microsoft.Network/ServiceEndpointPolicies`;
export const GROUP_POLICIES_PATH =
  `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/serviceEndpointPolicies`;
export const POLICY_PATH = `${GROUP_POLICIES_PATH}/${POLICY_NAME}`;
export const DEFINITIONS_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions`;
export const DEFINITION_PATH = `${DEFINITIONS_PATH}/${DEFINITION_NAME}`;

export const POLICY_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceEndpointPolicyName: POLICY_NAME,
} as const;

export const DEFINITION_PARAMS = {
  ...POLICY_PARAMS,
  serviceEndpointPolicyDefinitionName: DEFINITION_NAME,
} as const;

export const POLICY = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY_NAME}`,
  location: "westus",
  name: POLICY_NAME,
  type: "Microsoft.Network/serviceEndpointPolicies",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "6A7C139D-8B8D-499B-B7CB-4F3F02A8A44F",
    serviceEndpointPolicyDefinitions: [],
    subnets: [],
  },
} as const;

export const POLICY_LIST = {
  value: [POLICY],
};

export const PAGED_POLICY_LIST = {
  value: [POLICY],
  nextLink: `https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.Network/ServiceEndpointPolicies?page=2`,
};

export const DEFINITION = {
  id: `${POLICY_PATH}/serviceEndpointPolicyDefinitions/${DEFINITION_NAME}`,
  name: DEFINITION_NAME,
  properties: {
    description: "Storage Service EndpointPolicy Definition",
    service: "Microsoft.Storage",
    serviceResources: [`/subscriptions/${SUB_ID}`],
  },
} as const;

export const DEFINITION_LIST = {
  value: [DEFINITION],
};

export const ERROR_RESPONSE = {
  code: "ResourceNotFound",
  message: "The Resource was not found.",
} as const;
