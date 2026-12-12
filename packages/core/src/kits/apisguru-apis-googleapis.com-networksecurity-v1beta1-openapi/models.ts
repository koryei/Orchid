/**
 * Wire models of the Network Security API plus the SDK parameter types.
 * Every interface is structural: fields are optional because the service
 * omits them, and no value is trusted without the hardening layer.
 */

import type { JsonObject } from "./harden";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter bag accepted by every SDK method. */
export type QueryBag = Record<string, QueryValue>;

/** Pagination parameters shared by every `list` endpoint. */
export type PageParams = {
  pageSize?: number;
  pageToken?: string;
};

/** Pagination plus filtering parameters used by collection listings. */
export type ListParams = PageParams & {
  filter?: string;
  orderBy?: string;
};

/**
 * Credential source for the client.
 *
 * The SDK collapses concurrent lookups into a single `getToken()` call, so a
 * burst of parallel requests can never trigger a refresh stampede. After a
 * `401` the rejected credential is handed to `invalidate` and refreshed once.
 */
export interface AuthProvider {
  /** Resolve the current bearer credential, refreshing it when expired. */
  getToken(): Promise<string>;
  /** Called with the rejected credential after a `401` response. */
  invalidate?(token: string): void;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Credential source; enables single-flight refresh and 401 recovery. */
  auth?: AuthProvider;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra query parameters (the Google `alt`, `fields`, `key`, ... parameters). */
  query?: QueryBag;
}

/** A long-running operation returned by mutating endpoints. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** Canonical status carried by {@link Operation} failures. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A generic empty message. */
export interface Empty {
  readonly empty?: never;
}

/** Fields shared by paginated responses. */
export interface Page {
  nextPageToken?: string;
  unreachable?: string[];
}

/** An address group: a reusable collection of IP/DNS items. */
export interface AddressGroup {
  name?: string;
  description?: string;
  capacity?: number;
  items?: string[];
  labels?: Record<string, string>;
  type?: "TYPE_UNSPECIFIED" | "IPV4" | "IPV6";
  createTime?: string;
  updateTime?: string;
  selfLink?: string;
}

/** Response of the address group list endpoint. */
export interface ListAddressGroupsResponse extends Page {
  addressGroups?: AddressGroup[];
}

/** Something that references an address group. */
export interface AddressGroupReference {
  firewallPolicy?: string;
  rulePriority?: number;
  securityPolicy?: string;
}

/** Response of the address group references endpoint. */
export interface ListAddressGroupReferencesResponse {
  addressGroupReferences?: AddressGroupReference[];
  nextPageToken?: string;
}

/** Request body of the address group add items endpoint. */
export interface AddAddressGroupItemsRequest {
  items?: string[];
  requestId?: string;
}

/** Request body of the address group remove items endpoint. */
export interface RemoveAddressGroupItemsRequest {
  items?: string[];
  requestId?: string;
}

/** Request body of the address group clone items endpoint. */
export interface CloneAddressGroupItemsRequest {
  sourceAddressGroup?: string;
  requestId?: string;
}

/** Request body of the operation cancel endpoint. */
export interface CancelOperationRequest {
  requestId?: string;
}

/** An authorization policy applied to a proxy or endpoint selector. */
export interface AuthorizationPolicy {
  name?: string;
  description?: string;
  action?: "ACTION_UNSPECIFIED" | "ALLOW" | "DENY";
  rules?: Rule[];
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** One authorization rule. */
export interface Rule {
  sources?: Source[];
  destinations?: Destination[];
}

/** Traffic source attributes. */
export interface Source {
  principals?: string[];
  ipBlocks?: string[];
}

/** Traffic destination attributes. */
export interface Destination {
  hosts?: string[];
  ports?: number[];
  methods?: string[];
  httpHeaderMatch?: HttpHeaderMatch;
}

/** HTTP header matcher. */
export interface HttpHeaderMatch {
  headerName?: string;
  regexMatch?: string;
}

/** Response of the authorization policy list endpoint. */
export interface ListAuthorizationPoliciesResponse extends Page {
  authorizationPolicies?: AuthorizationPolicy[];
}

/** A client-side TLS policy. */
export interface ClientTlsPolicy {
  name?: string;
  description?: string;
  sni?: string;
  serverValidationCa?: ValidationCa[];
  clientCertificate?: CertificateProvider;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** Response of the client TLS policy list endpoint. */
export interface ListClientTlsPoliciesResponse extends Page {
  clientTlsPolicies?: ClientTlsPolicy[];
}

/** A certificate authority used to validate a peer. */
export interface ValidationCa {
  certificateProviderInstance?: CertificateProviderInstance;
  grpcEndpoint?: GrpcEndpoint;
}

/** Mechanism used to load certificate material. */
export interface CertificateProvider {
  certificateProviderInstance?: CertificateProviderInstance;
  grpcEndpoint?: GrpcEndpoint;
}

/** Plugin instance that serves certificates. */
export interface CertificateProviderInstance {
  pluginInstance?: string;
}

/** gRPC endpoint of a certificate provider. */
export interface GrpcEndpoint {
  targetUri?: string;
}

/** A firewall endpoint. */
export interface FirewallEndpoint {
  name?: string;
  description?: string;
  billingProjectId?: string;
  labels?: Record<string, string>;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "DELETING" | "INACTIVE";
  reconciling?: boolean;
  associations?: FirewallEndpointAssociationReference[];
  associatedNetworks?: string[];
  createTime?: string;
  updateTime?: string;
}

/** Subset of an association exposed on the endpoint. */
export interface FirewallEndpointAssociationReference {
  name?: string;
  network?: string;
}

/** Response of the firewall endpoint list endpoint. */
export interface ListFirewallEndpointsResponse extends Page {
  firewallEndpoints?: FirewallEndpoint[];
}

/** An association between a network and a firewall endpoint. */
export interface FirewallEndpointAssociation {
  name?: string;
  network?: string;
  firewallEndpoint?: string;
  tlsInspectionPolicy?: string;
  labels?: Record<string, string>;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "DELETING" | "INACTIVE";
  reconciling?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** Response of the firewall endpoint association list endpoint. */
export interface ListFirewallEndpointAssociationsResponse extends Page {
  firewallEndpointAssociations?: FirewallEndpointAssociation[];
}

/** A gateway security policy. */
export interface GatewaySecurityPolicy {
  name?: string;
  description?: string;
  tlsInspectionPolicy?: string;
  createTime?: string;
  updateTime?: string;
}

/** Response of the gateway security policy list endpoint. */
export interface ListGatewaySecurityPoliciesResponse extends Page {
  gatewaySecurityPolicies?: GatewaySecurityPolicy[];
}

/** A rule nested inside a gateway security policy. */
export interface GatewaySecurityPolicyRule {
  name?: string;
  description?: string;
  priority?: number;
  enabled?: boolean;
  sessionMatcher?: string;
  applicationMatcher?: string;
  basicProfile?: "BASIC_PROFILE_UNSPECIFIED" | "ALLOW" | "DENY";
  tlsInspectionEnabled?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** Response of the gateway security policy rule list endpoint. */
export interface ListGatewaySecurityPolicyRulesResponse extends Page {
  gatewaySecurityPolicyRules?: GatewaySecurityPolicyRule[];
}

/** A security profile configuring one profile type. */
export interface SecurityProfile {
  name?: string;
  description?: string;
  type?: "PROFILE_TYPE_UNSPECIFIED" | "THREAT_PREVENTION";
  labels?: Record<string, string>;
  etag?: string;
  threatPreventionProfile?: ThreatPreventionProfile;
  createTime?: string;
  updateTime?: string;
}

/** Threat prevention configuration. */
export interface ThreatPreventionProfile {
  severityOverrides?: SeverityOverride[];
  threatOverrides?: ThreatOverride[];
}

/** Override for one severity level. */
export interface SeverityOverride {
  severity?: "SEVERITY_UNSPECIFIED" | "INFORMATIONAL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  action?: "THREAT_ACTION_UNSPECIFIED" | "DEFAULT_ACTION" | "ALLOW" | "ALERT" | "DENY";
}

/** Override for one threat signature. */
export interface ThreatOverride {
  threatId?: string;
  type?: "THREAT_TYPE_UNSPECIFIED" | "UNKNOWN" | "VULNERABILITY" | "ANTIVIRUS" | "SPYWARE" | "DNS";
  action?: "THREAT_ACTION_UNSPECIFIED" | "DEFAULT_ACTION" | "ALLOW" | "ALERT" | "DENY";
}

/** Response of the security profile list endpoint. */
export interface ListSecurityProfilesResponse extends Page {
  securityProfiles?: SecurityProfile[];
}

/** A group of security profiles. */
export interface SecurityProfileGroup {
  name?: string;
  description?: string;
  threatPreventionProfile?: string;
  labels?: Record<string, string>;
  etag?: string;
  createTime?: string;
  updateTime?: string;
}

/** Response of the security profile group list endpoint. */
export interface ListSecurityProfileGroupsResponse extends Page {
  securityProfileGroups?: SecurityProfileGroup[];
}

/** A server-side TLS policy. */
export interface ServerTlsPolicy {
  name?: string;
  description?: string;
  allowOpen?: boolean;
  serverCertificate?: CertificateProvider;
  mtlsPolicy?: MtlsPolicy;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** Mutual TLS configuration for a server TLS policy. */
export interface MtlsPolicy {
  clientValidationCa?: ValidationCa[];
  clientValidationMode?: "CLIENT_VALIDATION_MODE_UNSPECIFIED" | "ALLOW_INVALID_OR_MISSING_CLIENT_CERT" | "REJECT_INVALID";
  clientValidationTrustConfig?: string;
}

/** Response of the server TLS policy list endpoint. */
export interface ListServerTlsPoliciesResponse extends Page {
  serverTlsPolicies?: ServerTlsPolicy[];
}

/** A TLS inspection policy bound to a CA pool. */
export interface TlsInspectionPolicy {
  name?: string;
  description?: string;
  caPool?: string;
  trustConfig?: string;
  excludePublicCaSet?: boolean;
  minTlsVersion?: "TLS_VERSION_UNSPECIFIED" | "TLS_1_0" | "TLS_1_1" | "TLS_1_2" | "TLS_1_3";
  tlsFeatureProfile?: "PROFILE_UNSPECIFIED" | "PROFILE_COMPATIBLE" | "PROFILE_MODERN" | "PROFILE_RESTRICTED" | "PROFILE_CUSTOM";
  customTlsFeatures?: string[];
  createTime?: string;
  updateTime?: string;
}

/** Response of the TLS inspection policy list endpoint. */
export interface ListTlsInspectionPoliciesResponse extends Page {
  tlsInspectionPolicies?: TlsInspectionPolicy[];
}

/** A reusable list of hosts, host patterns, URLs and URL patterns. */
export interface UrlList {
  name?: string;
  description?: string;
  values?: string[];
  createTime?: string;
  updateTime?: string;
}

/** Response of the URL list list endpoint. */
export interface ListUrlListsResponse extends Page {
  urlLists?: UrlList[];
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, JsonObject>;
}

/** Response of the locations list endpoint. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of the operations list endpoint. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** An IAM policy. */
export interface IamPolicy {
  version?: number;
  bindings?: IamBinding[];
  auditConfigs?: IamAuditConfig[];
  etag?: string;
}

/** One IAM role binding. */
export interface IamBinding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Common Expression Language expression attached to a binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Audit logging configuration for a service. */
export interface IamAuditConfig {
  service?: string;
  auditLogConfigs?: IamAuditLogConfig[];
}

/** Logging configuration for one permission type. */
export interface IamAuditLogConfig {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

/** Request body of the set IAM policy endpoint. */
export interface SetIamPolicyRequest {
  policy?: IamPolicy;
  updateMask?: string;
}

/** Request body of the test IAM permissions endpoint. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response of the test IAM permissions endpoint. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Return type of every generated operation method. */
export type OperationResult = Record<string, unknown>;
