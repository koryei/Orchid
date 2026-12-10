/**
 * Hand-written TypeScript types for the Cloud Identity-Aware Proxy API (v1).
 *
 * Only the fields that are useful to SDK consumers are modelled; every schema
 * also accepts arbitrary additional JSON members because the API is
 * forward-compatible (new fields are added without notice).
 */

/** Arbitrary JSON object, used for forward-compatible schema members. */
export type JsonObject = Record<string, unknown>;

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** An Identity and Access Management policy expression. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates members (principals) with a role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** An IAM policy specifying access controls for a Google Cloud resource. */
export interface Policy {
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  requestedPolicyVersion?: number;
}

/** Request message for `GetIamPolicy`. */
export interface GetIamPolicyRequest {
  options?: GetPolicyOptions;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** The request sent to ResetIdentityAwareProxyClientSecret. */
export interface ResetIdentityAwareProxyClientSecretRequest {
  readonly [key: string]: unknown;
}

/** Response message for ValidateAttributeExpression. */
export interface ValidateIapAttributeExpressionResponse {
  readonly [key: string]: unknown;
}

/** A TunnelDestGroup. */
export interface TunnelDestGroup {
  cidrs?: string[];
  fqdns?: string[];
  name?: string;
}

/** The response from ListTunnelDestGroups. */
export interface ListTunnelDestGroupsResponse {
  nextPageToken?: string;
  tunnelDestGroups?: TunnelDestGroup[];
}

/** OAuth brand data. */
export interface Brand {
  applicationTitle?: string;
  name?: string;
  orgInternalOnly?: boolean;
  supportEmail?: string;
}

/** Response message for ListBrands. */
export interface ListBrandsResponse {
  brands?: Brand[];
}

/** Contains the data that describes an Identity Aware Proxy owned client. */
export interface IdentityAwareProxyClient {
  displayName?: string;
  name?: string;
  secret?: string;
}

/** Response message for ListIdentityAwareProxyClients. */
export interface ListIdentityAwareProxyClientsResponse {
  identityAwareProxyClients?: IdentityAwareProxyClient[];
  nextPageToken?: string;
}

/** Custom content configuration for the access denied page. */
export interface AccessDeniedPageSettings {
  accessDeniedPageUri?: string;
  generateTroubleshootingUri?: boolean;
  remediationTokenGenerationEnabled?: boolean;
}

/** Configuration for IAP allowed domains. */
export interface AllowedDomainsSettings {
  domains?: string[];
  enable?: boolean;
}

/** Allows customers to configure HTTP request paths that bypass auth. */
export interface CorsSettings {
  allowHttpOptions?: boolean;
}

/** Configuration for RCToken generated for service mesh workloads. */
export interface CsmSettings {
  rctokenAud?: string;
}

/** Allows customers to configure tenant_id for GCIP instance per-app. */
export interface GcipSettings {
  loginPageUri?: string;
  tenantIds?: string[];
}

/** Configuration for OAuth login and consent flow behavior. */
export interface OAuthSettings {
  loginHint?: string;
  programmaticClients?: string[];
}

/** An internal name for an IAM policy. */
export interface PolicyName {
  id?: string;
  region?: string;
  type?: string;
}

/** IAM resource to check permissions on. */
export interface Resource {
  expectedNextState?: JsonObject;
  labels?: Record<string, string>;
  name?: string;
  service?: string;
  type?: string;
}

/** Allows google-internal teams to delegate permission checks to a tenant project. */
export interface PolicyDelegationSettings {
  iamPermission?: string;
  iamServiceName?: string;
  policyName?: PolicyName;
  resource?: Resource;
}

/** Configuration for IAP reauthentication policies. */
export interface ReauthSettings {
  maxAge?: string;
  method?: string;
  policyType?: string;
}

/** Configuration for propagating attributes to applications protected by IAP. */
export interface AttributePropagationSettings {
  enable?: boolean;
  expression?: string;
  outputCredentials?: string[];
}

/** Access related settings for IAP protected apps. */
export interface AccessSettings {
  allowedDomainsSettings?: AllowedDomainsSettings;
  corsSettings?: CorsSettings;
  gcipSettings?: GcipSettings;
  oauthSettings?: OAuthSettings;
  policyDelegationSettings?: PolicyDelegationSettings;
  reauthSettings?: ReauthSettings;
}

/** Wrapper over application specific settings for IAP. */
export interface ApplicationSettings {
  accessDeniedPageSettings?: AccessDeniedPageSettings;
  attributePropagationSettings?: AttributePropagationSettings;
  cookieDomain?: string;
  csmSettings?: CsmSettings;
}

/** The IAP configurable settings. */
export interface IapSettings {
  accessSettings?: AccessSettings;
  applicationSettings?: ApplicationSettings;
  name?: string;
}
