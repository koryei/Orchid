import type { AuthorizationServerCollection, AuthorizationServerContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const AUTHSID = "newauthServer2";

const SERVERS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers`;

export const SERVERS_URL_PATH = SERVERS_PATH;
export const SERVER_URL_PATH = `${SERVERS_PATH}/${AUTHSID}`;
export const SECRETS_URL_PATH = `${SERVER_URL_PATH}/listSecrets`;

export const SERVER_ENTITY: AuthorizationServerContract = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers/${AUTHSID}`,
  name: AUTHSID,
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
    authorizationMethods: ["GET"],
    bearerTokenSendingMethods: ["authorizationHeader"],
    clientAuthenticationMethod: ["Basic"],
    clientId: "1",
    clientRegistrationEndpoint: "https://www.contoso.com/apps",
    defaultScope: "read write",
    description: "test server",
    displayName: "test3",
    grantTypes: ["authorizationCode", "implicit"],
    supportState: true,
    tokenEndpoint: "https://www.contoso.com/oauth2/token",
  },
};

export const SERVER_PAGE: AuthorizationServerCollection = {
  count: 2,
  nextLink: "",
  value: [
    SERVER_ENTITY,
    {
      id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/authorizationServers/newauthServer`,
      name: "newauthServer",
      type: "Microsoft.ApiManagement/service/authorizationServers",
      properties: {
        authorizationEndpoint: "https://www.contoso.com/oauth2/auth",
        clientId: "1",
        clientRegistrationEndpoint: "https://www.contoso.com/apps",
        displayName: "test2",
        grantTypes: ["authorizationCode"],
      },
    },
  ],
};

export const NEXT_PAGE: AuthorizationServerCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [SERVER_ENTITY],
};

export const SECRETS: { clientSecret: string } = { clientSecret: "2" };

export const BASE_SCOPE = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const SERVER_SCOPE = { ...BASE_SCOPE, authsid: AUTHSID } as const;
