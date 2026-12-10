import type { IdentityProviderContract, IdentityProviderList } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const PROVIDER_NAME = "aad";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const PROVIDERS_TEMPLATE = `${SERVICE_TEMPLATE}/identityProviders`;
export const PROVIDER_TEMPLATE = `${PROVIDERS_TEMPLATE}/{identityProviderName}`;
export const SECRETS_TEMPLATE = `${PROVIDER_TEMPLATE}/listSecrets`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const PROVIDER_PATH = `${SERVICE_PATH}/identityProviders/${PROVIDER_NAME}`;

export const IDENTITY_PROVIDER: IdentityProviderContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/identityProviders/aad`,
  name: "aad",
  type: "Microsoft.ApiManagement/service/identityProviders",
  properties: {
    type: "aad",
    clientId: "client-id-value",
    allowedTenants: ["orchid.onmicrosoft.com"],
  },
};

export const IDENTITY_PROVIDER_LIST: IdentityProviderList = {
  value: [
    IDENTITY_PROVIDER,
    {
      name: "facebook",
      properties: { type: "facebook", clientId: "fb-client" },
    },
  ],
  count: 2,
};
