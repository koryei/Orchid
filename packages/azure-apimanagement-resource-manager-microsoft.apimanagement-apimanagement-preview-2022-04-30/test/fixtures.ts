import type {
  AuthorizationServerCollection,
  AuthorizationServerContract,
  AuthorizationServerSecretsContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const AUTHSID = "auth-server-1";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const AUTHORIZATION_SERVERS_TEMPLATE = `${SERVICE_TEMPLATE}/authorizationServers`;
export const AUTHORIZATION_SERVER_TEMPLATE = `${AUTHORIZATION_SERVERS_TEMPLATE}/{authsid}`;
export const AUTHORIZATION_SERVER_SECRETS_TEMPLATE = `${AUTHORIZATION_SERVER_TEMPLATE}/listSecrets`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const AUTHORIZATION_SERVERS_PATH = `${SERVICE_PATH}/authorizationServers`;
export const AUTHORIZATION_SERVER_PATH = `${AUTHORIZATION_SERVERS_PATH}/${AUTHSID}`;

export const AUTHORIZATION_SERVER: AuthorizationServerContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers/${AUTHSID}`,
  name: AUTHSID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    displayName: "Orchid OAuth2 Server",
    description: "Authorization server used by the Orchid test suite",
    clientId: "orchid-client",
    authorizationEndpoint: "https://login.example.test/oauth2/authorize",
    tokenEndpoint: "https://login.example.test/oauth2/token",
    grantTypes: ["authorizationCode", "clientCredentials"],
    clientAuthenticationMethod: ["Basic"],
    bearerTokenSendingMethods: ["authorizationHeader"],
    supportState: true,
    defaultScope: "api://orchid/.default",
  },
};

export const AUTHORIZATION_SERVER_COLLECTION: AuthorizationServerCollection = {
  value: [AUTHORIZATION_SERVER],
  count: 1,
  nextLink: "https://management.azure.com/next-page",
};

export const AUTHORIZATION_SERVER_SECRETS: AuthorizationServerSecretsContract = {
  clientSecret: "super-secret-value",
  resourceOwnerUsername: "owner",
  resourceOwnerPassword: "password",
};

export const ETAG = "\"AAAAAAAAG7Q=\"";
