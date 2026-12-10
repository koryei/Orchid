import type { IdentityProviderContract, IdentityProviderList } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  collection:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders",
  entity:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
} as const;

export const COLLECTION_PATH = `${SERVICE_BASE}/identityProviders`;
export const ENTITY_PATH = `${COLLECTION_PATH}/aadB2C`;

export const PROVIDER: IdentityProviderContract = {
  id: ENTITY_PATH,
  name: "aadB2C",
  type: "Microsoft.ApiManagement/service/identityProviders",
  properties: {
    allowedTenants: ["samirtestbc.onmicrosoft.com"],
    clientId: "315c8e2b-29fc-413d-822f-4efab7f43c42",
    clientSecret: "SnE4laLjmxc2QKWTPoRxOiwvSnnwMCFN",
    signinPolicyName: "B2C_1_signup-policy",
    signupPolicyName: "B2C_1_Signup_Default",
    type: "aadB2C",
  },
};

export const PROVIDER_LIST: IdentityProviderList = {
  nextLink: "",
  value: [PROVIDER],
};

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;

export const ENTITY = { ...SERVICE, identityProviderName: "aadB2C" } as const;
