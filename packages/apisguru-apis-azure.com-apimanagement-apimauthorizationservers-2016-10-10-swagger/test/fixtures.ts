import type { AuthorizationServerCollection, OAuth2AuthorizationServerContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg-orchid";
export const SERVICE_NAME = "apim-orchid";
export const AUTHSID = "auth-server-1";

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers`;
export const SERVER_PATH = `${SERVICE_PATH}/${AUTHSID}`;

export const SERVER: OAuth2AuthorizationServerContract = {
  id: `/authorizationServers/${AUTHSID}`,
  name: "Orchid OAuth",
  description: "Test authorization server",
  clientId: "client-id-1",
  clientRegistrationEndpoint: "https://example.test/register",
  authorizationEndpoint: "https://example.test/authorize",
  tokenEndpoint: "https://example.test/token",
  grantTypes: ["authorizationCode", "clientCredentials"],
  authorizationMethods: ["GET", "POST"],
  bearerTokenSendingMethods: ["authorizationHeader"],
  clientAuthenticationMethod: ["Basic"],
  defaultScope: "api://default/.default",
  supportState: true,
  tokenBodyParameters: [{ name: "resource", value: "https://example.test" }],
};

export const COLLECTION: AuthorizationServerCollection = {
  count: 1,
  value: [SERVER],
};

export const ERROR_BODY = {
  code: "NotFound",
  message: "Authorization server not found",
  details: [{ code: "ResourceNotFound", message: "missing", target: "authsid" }],
};

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const SERVER_PARAMS = { ...SERVICE_PARAMS, authsid: AUTHSID } as const;
