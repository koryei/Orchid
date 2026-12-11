import type { EndpointRow } from "./types";

/**
 * Operations 1-21 of the Conjur OpenAPI document: server status,
 * authentication (Azure, GCP, IAM, JWT, Kubernetes, LDAP, OIDC, API keys,
 * passwords, access tokens) and the certificate authority sign endpoint.
 */
export const ENDPOINTS_PART_1: readonly EndpointRow[] = [
  ["GET", "/authenticators", "getAuthenticators", "Details about which authenticators are on the Conjur Server"],
  ["POST", "/authn-azure/{service_id}/{account}/{login}/authenticate", "getAccessTokenViaAzure", "Gets a short-lived access token for applications running in Azure"],
  ["POST", "/authn-gcp/{account}/authenticate", "getAccessTokenViaGCP", "Gets a short-lived access token for applications running in Google Cloud Platform"],
  ["GET", "/authn-gcp/{account}/status", "getGCPAuthenticatorStatus", "Details whether an authentication service has been configured properly"],
  ["POST", "/authn-iam/{service_id}/{account}/{login}/authenticate", "getAccessTokenViaAWS", "Get a short-lived access token for applications running in AWS"],
  ["POST", "/authn-jwt/{service_id}/{account}/authenticate", "getAccessTokenViaJWT", "Gets a short-lived access token for applications using JSON Web Token"],
  ["POST", "/authn-jwt/{service_id}/{account}/{id}/authenticate", "getAccessTokenViaJWTWithId", "Gets a short-lived access token for applications using JSON Web Token with an ID"],
  ["POST", "/authn-k8s/{service_id}/inject_client_cert", "k8sInjectClientCert", "Sends Conjur a certificate signing request for a Kubernetes pod"],
  ["POST", "/authn-k8s/{service_id}/{account}/{login}/authenticate", "getAccessTokenViaKubernetes", "Gets a short-lived access token for applications running in Kubernetes"],
  ["GET", "/authn-ldap/{service_id}/{account}/login", "getAPIKeyViaLDAP", "Gets the Conjur API key of a user given the LDAP username and password"],
  ["POST", "/authn-ldap/{service_id}/{account}/{login}/authenticate", "getAccessTokenViaLDAP", "Gets a short-lived access token for users and hosts using their LDAP identity"],
  ["POST", "/authn-oidc/{service_id}/{account}/authenticate", "getAccessTokenViaOIDC", "Gets a short-lived access token for applications using OpenID Connect"],
  ["PUT", "/authn/{account}/api_key", "rotateApiKey", "Rotates a role's API key"],
  ["GET", "/authn/{account}/login", "getAPIKey", "Gets the API key of a user given the username and password"],
  ["PUT", "/authn/{account}/password", "changePassword", "Changes a user's password"],
  ["POST", "/authn/{account}/{login}/authenticate", "getAccessToken", "Gets a short-lived access token required in the header of most API requests"],
  ["POST", "/ca/{account}/{service_id}/sign", "sign", "Gets a signed certificate from the configured Certificate Authority service"],
  ["GET", "/health", "health", "Health info about conjur"],
  ["POST", "/host_factories/hosts", "createHost", "Creates a Host using the Host Factory"],
  ["POST", "/host_factory_tokens", "createToken", "Creates one or more host identity tokens"],
  ["DELETE", "/host_factory_tokens/{token}", "revokeToken", "Revokes a host factory token, immediately disabling it"],
];
