import type {
  AuthorizationServerCollection,
  AuthorizationServerContract,
  AuthorizationServerSecretsContract,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  authorizationServers:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers",
  authorizationServer:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}",
  authorizationServerSecrets:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationServers/{authsid}/listSecrets",
} as const;

export const AUTH_SERVER_PATH = `${SERVICE_BASE}/authorizationServers/authserver1`;

export const AUTH_SERVER: AuthorizationServerContract = {
  id: AUTH_SERVER_PATH,
  name: "authserver1",
  type: "Microsoft.ApiManagement/service/authorizationServers",
  properties: {
    authorizationEndpoint: "https://example.test/authorize",
    authorizationMethods: ["GET"],
    bearerTokenSendingMethods: ["authorizationHeader"],
    clientAuthenticationMethod: ["Basic"],
    clientId: "client-id-value",
    clientRegistrationEndpoint: "https://example.test/register",
    defaultScope: "scope-1",
    description: "Sample authorization server",
    displayName: "Sample Auth Server",
    grantTypes: ["authorizationCode", "implicit"],
    resourceOwnerPassword: "password-value",
    resourceOwnerUsername: "user@example.test",
    supportState: true,
    tokenBodyParameters: [{ name: "grant_type", value: "authorization_code" }],
    tokenEndpoint: "https://example.test/token",
  },
};

export const AUTH_SERVER_COLLECTION: AuthorizationServerCollection = {
  count: 1,
  nextLink: "",
  value: [AUTH_SERVER],
};

export const AUTH_SERVER_SECRETS: AuthorizationServerSecretsContract = {
  clientSecret: "client-secret-value",
  resourceOwnerPassword: "password-value",
  resourceOwnerUsername: "user@example.test",
};

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;

export const AUTH_SERVER_PARAMS = { ...SERVICE, authsid: "authserver1" } as const;
