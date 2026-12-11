import type {
  ClientSecretContract,
  IdentityProviderContract,
  IdentityProviderList,
  IdentityProviderParams,
  ServiceParams,
} from "../src/client";

export const SERVICE_PARAMS: ServiceParams = {
  subscriptionId: "12345678-1234-1234-1234-123456789012",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

export const IDENTITY_PROVIDER_PARAMS: IdentityProviderParams = {
  ...SERVICE_PARAMS,
  identityProviderName: "aad",
};

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const IDENTITY_PROVIDERS_TEMPLATE = `${SERVICE_TEMPLATE}/identityProviders`;
export const IDENTITY_PROVIDER_TEMPLATE = `${IDENTITY_PROVIDERS_TEMPLATE}/{identityProviderName}`;

export const SERVICE_PATH = `/subscriptions/${SERVICE_PARAMS.subscriptionId}/resourceGroups/${SERVICE_PARAMS.resourceGroupName}/providers/Microsoft.ApiManagement/service/${SERVICE_PARAMS.serviceName}`;
export const IDENTITY_PROVIDERS_PATH = `${SERVICE_PATH}/identityProviders`;
export const IDENTITY_PROVIDER_PATH = `${IDENTITY_PROVIDERS_PATH}/${IDENTITY_PROVIDER_PARAMS.identityProviderName}`;

export const IDENTITY_PROVIDER: IdentityProviderContract = {
  id: `/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/identityProviders/aad`,
  name: "aad",
  type: "aad",
  clientId: "client-id-value",
  allowedTenants: ["tenant-one", "tenant-two"],
  authority: "login.microsoftonline.com",
  signinTenant: "common",
};

export const IDENTITY_PROVIDER_LIST: IdentityProviderList = {
  value: [IDENTITY_PROVIDER],
  nextLink: "https://management.azure.com/next",
};

export const CLIENT_SECRET: ClientSecretContract = { clientSecret: "super-secret-value" };
