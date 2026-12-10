import type { ClientSecretContract, IdentityProviderContract, IdentityProviderList } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const PROVIDER_NAME = "aad";
export const ETAG = "\"AAAAAAAABBBBBBBB\"";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const PROVIDERS_TEMPLATE = `${SERVICE_TEMPLATE}/identityProviders`;
export const PROVIDER_ITEM_TEMPLATE = `${PROVIDERS_TEMPLATE}/{identityProviderName}`;
export const SECRETS_TEMPLATE = `${PROVIDER_ITEM_TEMPLATE}/listSecrets`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const PROVIDER_PATH = `${SERVICE_PATH}/identityProviders/${PROVIDER_NAME}`;

export const PROVIDER: IdentityProviderContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/identityProviders/${PROVIDER_NAME}`,
  name: PROVIDER_NAME,
  type: "aad",
  clientId: "client-id-1",
  clientSecret: "client-secret-1",
  allowedTenants: ["contoso.onmicrosoft.com"],
};

export const PROVIDERS: IdentityProviderList = {
  value: [PROVIDER, { name: "google", type: "google", clientId: "google-id" }],
  count: 2,
};

export const SECRET: ClientSecretContract = { clientSecret: "rotated-secret" };

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const PROVIDER_PARAMS = {
  ...SERVICE_PARAMS,
  identityProviderName: PROVIDER_NAME,
} as const;
