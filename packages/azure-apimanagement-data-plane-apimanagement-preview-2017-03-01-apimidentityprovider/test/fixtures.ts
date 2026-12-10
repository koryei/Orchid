import type { IdentityProviderContract, IdentityProviderList } from "../src/client";

export const BASE_URL = "https://apim.example.test";

export const TEMPLATES = {
  collection: "/identityProviders",
  entity: "/identityProviders/{identityProviderName}",
} as const;

export const COLLECTION_PATH = "/identityProviders";
export const ENTITY_PATH = "/identityProviders/aadB2C";

export const PROVIDER: IdentityProviderContract = {
  id: ENTITY_PATH,
  properties: {
    allowedTenants: ["contoso.onmicrosoft.com"],
    clientId: "315c8e2b-29fc-413d-822f-4efab7f43c42",
    clientSecret: "redacted-client-secret",
    signinPolicyName: "B2C_1_signin",
    signupPolicyName: "B2C_1_signup",
    type: "aadB2C",
  },
};

export const PROVIDER_LIST: IdentityProviderList = {
  count: 1,
  value: [PROVIDER],
};

export const ENTITY = { identityProviderName: "aadB2C" } as const;
