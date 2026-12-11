/**
 * Zero-dependency TypeScript SDK for the Network Security API
 * (`apisguru-apis-googleapis.com-networksecurity-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input (path parameters, query keys, JSON bodies, header values,
 * credentials) passes through an explicit hardening layer before it reaches the
 * network, so SSRF, path traversal, prototype pollution, CRLF injection, payload
 * amplification and credential leakage are rejected at the boundary.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta1/{addressGroup}:addItems", operationId: "networksecurity.projects.locations.addressGroups.addItems" },
  { method: "POST", path: "/v1beta1/{addressGroup}:cloneItems", operationId: "networksecurity.projects.locations.addressGroups.cloneItems" },
  { method: "GET", path: "/v1beta1/{addressGroup}:listReferences", operationId: "networksecurity.projects.locations.addressGroups.listReferences" },
  { method: "POST", path: "/v1beta1/{addressGroup}:removeItems", operationId: "networksecurity.projects.locations.addressGroups.removeItems" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "networksecurity.projects.locations.urlLists.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "networksecurity.projects.locations.urlLists.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "networksecurity.projects.locations.urlLists.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "networksecurity.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "networksecurity.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "networksecurity.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1beta1/{parent}/addressGroups", operationId: "networksecurity.projects.locations.addressGroups.list" },
  { method: "POST", path: "/v1beta1/{parent}/addressGroups", operationId: "networksecurity.projects.locations.addressGroups.create" },
  { method: "GET", path: "/v1beta1/{parent}/authorizationPolicies", operationId: "networksecurity.projects.locations.authorizationPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/authorizationPolicies", operationId: "networksecurity.projects.locations.authorizationPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/clientTlsPolicies", operationId: "networksecurity.projects.locations.clientTlsPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/clientTlsPolicies", operationId: "networksecurity.projects.locations.clientTlsPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/firewallEndpointAssociations", operationId: "networksecurity.projects.locations.firewallEndpointAssociations.list" },
  { method: "POST", path: "/v1beta1/{parent}/firewallEndpointAssociations", operationId: "networksecurity.projects.locations.firewallEndpointAssociations.create" },
  { method: "GET", path: "/v1beta1/{parent}/firewallEndpoints", operationId: "networksecurity.organizations.locations.firewallEndpoints.list" },
  { method: "POST", path: "/v1beta1/{parent}/firewallEndpoints", operationId: "networksecurity.organizations.locations.firewallEndpoints.create" },
  { method: "GET", path: "/v1beta1/{parent}/gatewaySecurityPolicies", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/gatewaySecurityPolicies", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/rules", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.list" },
  { method: "POST", path: "/v1beta1/{parent}/rules", operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.create" },
  { method: "GET", path: "/v1beta1/{parent}/securityProfileGroups", operationId: "networksecurity.organizations.locations.securityProfileGroups.list" },
  { method: "POST", path: "/v1beta1/{parent}/securityProfileGroups", operationId: "networksecurity.organizations.locations.securityProfileGroups.create" },
  { method: "GET", path: "/v1beta1/{parent}/securityProfiles", operationId: "networksecurity.organizations.locations.securityProfiles.list" },
  { method: "POST", path: "/v1beta1/{parent}/securityProfiles", operationId: "networksecurity.organizations.locations.securityProfiles.create" },
  { method: "GET", path: "/v1beta1/{parent}/serverTlsPolicies", operationId: "networksecurity.projects.locations.serverTlsPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/serverTlsPolicies", operationId: "networksecurity.projects.locations.serverTlsPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/tlsInspectionPolicies", operationId: "networksecurity.projects.locations.tlsInspectionPolicies.list" },
  { method: "POST", path: "/v1beta1/{parent}/tlsInspectionPolicies", operationId: "networksecurity.projects.locations.tlsInspectionPolicies.create" },
  { method: "GET", path: "/v1beta1/{parent}/urlLists", operationId: "networksecurity.projects.locations.urlLists.list" },
  { method: "POST", path: "/v1beta1/{parent}/urlLists", operationId: "networksecurity.projects.locations.urlLists.create" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "networksecurity.projects.locations.serverTlsPolicies.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "networksecurity.projects.locations.serverTlsPolicies.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "networksecurity.projects.locations.serverTlsPolicies.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter bag accepted by every SDK method. */
export type QueryBag = Record<string, QueryValue>;

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Any JSON object. */
export type JsonObject = { [key: string]: JsonValue };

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

/** Constructor options for {@link NetworkSecurityClient}. */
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

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE_URL = "https://networksecurity.googleapis.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Hard limits that keep hostile payloads from exhausting memory or the stack. */
const MAX_PATH_PARAM_LENGTH = 1_024;
const MAX_QUERY_VALUE_LENGTH = 4_096;
const MAX_HEADER_VALUE_LENGTH = 8_192;
const MAX_BODY_LENGTH = 8_192;
const MAX_RESPONSE_BYTES = 1_048_576;
const MAX_JSON_DEPTH = 24;
const MAX_JSON_NODES = 5_000;

/** Keys that would mutate an object prototype when assigned. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_|~-]+$/;
const QUERY_NAME = /^[A-Za-z0-9_.$\[\]-]+$/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Strip anything that looks like a credential from a message before it escapes. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/\bya29\.[A-Za-z0-9._-]+/g, "[REDACTED]")
    .replace(/([?&](?:key|access_token|id_token|token|api_key|apikey|secret)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Accepts both forms allowed by RFC 9110: delta-seconds and an HTTP-date.
 * Anything unparsable or negative yields `0` so the caller falls back to its
 * own exponential backoff instead of waiting forever.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  if (!value) {
    return 0;
  }
  const trimmed = value.trim();
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.ceil(Number(trimmed) * 1_000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(date - now, 0);
}

/** Reject CRLF (and NUL) so a value cannot terminate a header or a status line. */
function guard(value: string, message: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(message);
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value exceeds the maximum accepted length");
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/** Every decoding of a value, so `%2e%2e` and `%252e%252e` cannot slip past a filter. */
function decodedVariants(value: string): string[] {
  const variants: string[] = [value];
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) break;
    variants.push(next);
    current = next;
  }
  return variants;
}

/** Reject traversal, encoded separators and absolute URLs in a path parameter. */
function assertSafePathValue(value: string, key: string): void {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  for (const variant of decodedVariants(value)) {
    const unsafe =
      /[\r\n\0\\?#]/.test(variant) ||
      /%2f|%5c|%00/i.test(variant) ||
      variant.startsWith("//") ||
      /^[a-z][a-z0-9+.-]*:/i.test(variant) ||
      variant.split("/").some((segment) => segment === ".." || segment === ".");
    if (unsafe) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
  }
}

function assertSafeQueryKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key) || !QUERY_NAME.test(key)) {
    throw new Error(`Unsafe query parameter name: ${key.slice(0, 64)}`);
  }
}

function assertSafeQueryValue(value: string): void {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in query value");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query value exceeds the maximum accepted length");
  }
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathValue(value, key);
    return value;
  });
}

interface SanitizeState {
  nodes: number;
}

/**
 * Deep-copy an outgoing payload into null-prototype containers while enforcing
 * depth, node and string budgets. Prototype-polluting keys are rejected instead
 * of assigned, so `__proto__` in a body can never reach an object prototype.
 */
function sanitizeJson(value: unknown, depth = 0, state: SanitizeState = { nodes: 0 }): JsonValue {
  state.nodes += 1;
  if (state.nodes > MAX_JSON_NODES) {
    throw new Error("Payload exceeds the maximum accepted size");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting exceeds the maximum accepted depth");
  }
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    if (value.length > MAX_BODY_LENGTH) {
      throw new Error("Payload string exceeds the maximum accepted length");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1, state));
  }
  if (typeof value === "object") {
    const out = Object.create(null) as JsonObject;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      out[key] = sanitizeJson(entry, depth + 1, state);
    }
    return out;
  }
  throw new Error("Unsupported JSON value in payload");
}

async function readLimited(response: Response): Promise<string> {
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error("Response body exceeds the maximum accepted size");
  }
  return text;
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 512));
    }
    return text.slice(0, 512);
  }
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

/**
 * Typed client for the Network Security API.
 *
 * @example
 * const client = new NetworkSecurityClient({ auth: { getToken: async () => token } });
 * const groups = await client.listAddressGroups("projects/p/locations/global");
 */
export class NetworkSecurityClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly backoff: number;
  private readonly fetchFn: FetchLike;
  private readonly auth: AuthProvider | undefined;
  private token: string | null = null;
  private pending: Promise<string> | null = null;
  private rejected: string | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.headers = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.backoff = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.auth = options.auth;
  }

  /**
   * Expand a path template and attach query parameters.
   *
   * The resolved URL is pinned to the configured origin, so a hostile path
   * parameter or query key can never redirect the request to another host.
   */
  buildUrl(template: string, pathParams: Record<string, string> = {}, query: QueryBag = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const baseUrl = new URL(base);
    const url = new URL(base + fillPath(template, pathParams));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username || url.password) {
      throw new Error("Credentials in URLs are not allowed (SSRF blocked)");
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      const text = String(value);
      assertSafeQueryValue(text);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /**
   * Resolve the bearer credential with single-flight semantics: concurrent
   * callers share one in-flight refresh instead of stampeding the token server.
   *
   * A failed lookup is cleared, so the next call retries the provider instead
   * of replaying the same rejection for the lifetime of the client.
   */
  private async currentToken(): Promise<string | null> {
    const auth = this.auth;
    if (!auth) {
      return null;
    }
    if (this.token !== null) {
      return this.token;
    }
    if (this.pending === null) {
      const inFlight = auth.getToken().then(
        (value) => {
          if (this.pending === inFlight) {
            this.token = value;
            this.pending = null;
          }
          return value;
        },
        (error: unknown) => {
          if (this.pending === inFlight) {
            this.pending = null;
          }
          throw error;
        }
      );
      this.pending = inFlight;
    }
    return this.pending;
  }

  /**
   * Drop the cached credential after it was rejected by the service.
   *
   * Only the credential that was actually rejected is discarded, and only the
   * first time: a concurrent request may already have installed a fresh token,
   * and reporting the same rejection twice would trigger a refresh stampede.
   */
  private rejectToken(token: string): void {
    if (this.rejected === token) {
      return;
    }
    this.rejected = token;
    if (this.token === token) {
      this.token = null;
      this.pending = null;
    }
    this.auth?.invalidate?.(token);
  }

  /**
   * Execute one request with timeout, retries, abort forwarding and JSON parsing.
   * `query` keys are sent verbatim; empty values are dropped.
   */
  private async call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: QueryBag,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, { ...query, ...options.query });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let attempt = 0;
    let refreshed = false;
    let lastError: unknown = null;
    const aborted = (): boolean => options.signal?.aborted === true;

    while (attempt <= this.retries) {
      // A caller that aborted during backoff must not fire another attempt.
      if (aborted()) {
        throw new Error(`Request aborted: ${method} ${template}`);
      }
      const token = await this.currentToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), guard(value, "Invalid CRLF sequence in header value"));
        }
        if (token !== null) {
          headers.set("Authorization", `Bearer ${guard(token, "Invalid CRLF sequence in credential")}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await readLimited(response), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && token !== null && this.auth && !refreshed) {
          refreshed = true;
          this.rejectToken(token);
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          attempt += 1;
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter > 0 ? Math.min(retryAfter, 2_000) : this.backoff * attempt);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${url.pathname}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (aborted()) {
          throw new Error(`Request aborted: ${method} ${template}`);
        }
        if (attempt < this.retries) {
          attempt += 1;
          await sleep(this.backoff * attempt);
          continue;
        }
        const message = error instanceof Error ? redactSecrets(error.message) : "Request failed";
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
  }

  /** Adds items to an address group. */
  addAddressGroupItems(
    addressGroup: string,
    body: AddAddressGroupItemsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{addressGroup}:addItems", { addressGroup }, {}, options, body);
  }

  /** Clones items from one address group to another. */
  cloneAddressGroupItems(
    addressGroup: string,
    body: CloneAddressGroupItemsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{addressGroup}:cloneItems", { addressGroup }, {}, options, body);
  }

  /** Lists references of an address group. */
  listAddressGroupReferences(
    addressGroup: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAddressGroupReferencesResponse> {
    return this.call("GET", "/v1beta1/{addressGroup}:listReferences", { addressGroup }, params, options);
  }

  /** Removes items from an address group. */
  removeAddressGroupItems(
    addressGroup: string,
    body: RemoveAddressGroupItemsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{addressGroup}:removeItems", { addressGroup }, {}, options, body);
  }

  /** Deletes a single URL list. */
  deleteUrlList(name: string, params: { force?: boolean } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call("DELETE", "/v1beta1/{name}", { name }, params, options);
  }

  /** Gets details of a single URL list. */
  getUrlList(name: string, options: RequestOptions = {}): Promise<UrlList> {
    return this.call("GET", "/v1beta1/{name}", { name }, {}, options);
  }

  /** Updates the parameters of a single URL list. */
  patchUrlList(
    name: string,
    body: UrlList,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("PATCH", "/v1beta1/{name}", { name }, params, options, body);
  }

  /** Lists information about the supported locations for this service. */
  listLocations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.call("GET", "/v1beta1/{name}/locations", { name }, params, options);
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.call("GET", "/v1beta1/{name}/operations", { name }, params, options);
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call("POST", "/v1beta1/{name}:cancel", { name }, {}, options, body);
  }

  /** Lists address groups in a given project and location. */
  listAddressGroups(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAddressGroupsResponse> {
    return this.call("GET", "/v1beta1/{parent}/addressGroups", { parent }, params, options);
  }

  /** Creates a new address group in a given project and location. */
  createAddressGroup(
    parent: string,
    body: AddressGroup,
    params: { addressGroupId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/addressGroups", { parent }, params, options, body);
  }

  /** Lists authorization policies in a given project and location. */
  listAuthorizationPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAuthorizationPoliciesResponse> {
    return this.call("GET", "/v1beta1/{parent}/authorizationPolicies", { parent }, params, options);
  }

  /** Creates a new authorization policy in a given project and location. */
  createAuthorizationPolicy(
    parent: string,
    body: AuthorizationPolicy,
    params: { authorizationPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/authorizationPolicies", { parent }, params, options, body);
  }

  /** Lists client TLS policies in a given project and location. */
  listClientTlsPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListClientTlsPoliciesResponse> {
    return this.call("GET", "/v1beta1/{parent}/clientTlsPolicies", { parent }, params, options);
  }

  /** Creates a new client TLS policy in a given project and location. */
  createClientTlsPolicy(
    parent: string,
    body: ClientTlsPolicy,
    params: { clientTlsPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/clientTlsPolicies", { parent }, params, options, body);
  }

  /** Lists firewall endpoint associations in a given project and location. */
  listFirewallEndpointAssociations(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListFirewallEndpointAssociationsResponse> {
    return this.call("GET", "/v1beta1/{parent}/firewallEndpointAssociations", { parent }, params, options);
  }

  /** Creates a new firewall endpoint association in a given project and location. */
  createFirewallEndpointAssociation(
    parent: string,
    body: FirewallEndpointAssociation,
    params: { firewallEndpointAssociationId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/firewallEndpointAssociations", { parent }, params, options, body);
  }

  /** Lists firewall endpoints in a given project or organization and location. */
  listFirewallEndpoints(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListFirewallEndpointsResponse> {
    return this.call("GET", "/v1beta1/{parent}/firewallEndpoints", { parent }, params, options);
  }

  /** Creates a new firewall endpoint in a given project or organization and location. */
  createFirewallEndpoint(
    parent: string,
    body: FirewallEndpoint,
    params: { firewallEndpointId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/firewallEndpoints", { parent }, params, options, body);
  }

  /** Lists gateway security policies in a given project and location. */
  listGatewaySecurityPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListGatewaySecurityPoliciesResponse> {
    return this.call("GET", "/v1beta1/{parent}/gatewaySecurityPolicies", { parent }, params, options);
  }

  /** Creates a new gateway security policy in a given project and location. */
  createGatewaySecurityPolicy(
    parent: string,
    body: GatewaySecurityPolicy,
    params: { gatewaySecurityPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/gatewaySecurityPolicies", { parent }, params, options, body);
  }

  /** Lists gateway security policy rules in a given policy. */
  listGatewaySecurityPolicyRules(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListGatewaySecurityPolicyRulesResponse> {
    return this.call("GET", "/v1beta1/{parent}/rules", { parent }, params, options);
  }

  /** Creates a new gateway security policy rule in a given policy. */
  createGatewaySecurityPolicyRule(
    parent: string,
    body: GatewaySecurityPolicyRule,
    params: { gatewaySecurityPolicyRuleId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/rules", { parent }, params, options, body);
  }

  /** Lists security profile groups in a given organization and location. */
  listSecurityProfileGroups(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecurityProfileGroupsResponse> {
    return this.call("GET", "/v1beta1/{parent}/securityProfileGroups", { parent }, params, options);
  }

  /** Creates a new security profile group in a given organization and location. */
  createSecurityProfileGroup(
    parent: string,
    body: SecurityProfileGroup,
    params: { securityProfileGroupId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/securityProfileGroups", { parent }, params, options, body);
  }

  /** Lists security profiles in a given organization and location. */
  listSecurityProfiles(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecurityProfilesResponse> {
    return this.call("GET", "/v1beta1/{parent}/securityProfiles", { parent }, params, options);
  }

  /** Creates a new security profile in a given organization and location. */
  createSecurityProfile(
    parent: string,
    body: SecurityProfile,
    params: { securityProfileId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/securityProfiles", { parent }, params, options, body);
  }

  /** Lists server TLS policies in a given project and location. */
  listServerTlsPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListServerTlsPoliciesResponse> {
    return this.call("GET", "/v1beta1/{parent}/serverTlsPolicies", { parent }, params, options);
  }

  /** Creates a new server TLS policy in a given project and location. */
  createServerTlsPolicy(
    parent: string,
    body: ServerTlsPolicy,
    params: { serverTlsPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/serverTlsPolicies", { parent }, params, options, body);
  }

  /** Lists TLS inspection policies in a given project and location. */
  listTlsInspectionPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListTlsInspectionPoliciesResponse> {
    return this.call("GET", "/v1beta1/{parent}/tlsInspectionPolicies", { parent }, params, options);
  }

  /** Creates a new TLS inspection policy in a given project and location. */
  createTlsInspectionPolicy(
    parent: string,
    body: TlsInspectionPolicy,
    params: { tlsInspectionPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/tlsInspectionPolicies", { parent }, params, options, body);
  }

  /** Lists URL lists in a given project and location. */
  listUrlLists(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListUrlListsResponse> {
    return this.call("GET", "/v1beta1/{parent}/urlLists", { parent }, params, options);
  }

  /** Creates a new URL list in a given project and location. */
  createUrlList(
    parent: string,
    body: UrlList,
    params: { urlListId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call("POST", "/v1beta1/{parent}/urlLists", { parent }, params, options, body);
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<IamPolicy> {
    return this.call(
      "GET",
      "/v1beta1/{resource}:getIamPolicy",
      { resource },
      { "options.requestedPolicyVersion": params.requestedPolicyVersion },
      options
    );
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: RequestOptions = {}): Promise<IamPolicy> {
    return this.call("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {}, options, body);
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.call("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, {}, options, body);
  }
}

/** Convenience factory mirroring `new NetworkSecurityClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityClient {
  return new NetworkSecurityClient(options);
}
