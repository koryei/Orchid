/**
 * Zero-dependency TypeScript SDK for the Network Security API
 * (`apisguru-apis-googleapis.com-networksecurity-v1beta1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Any JSON object. */
export type JsonObject = { [key: string]: JsonValue };

/** Pagination parameters shared by every `list` endpoint. */
export interface PageParams {
  pageSize?: number;
  pageToken?: string;
}

/** Pagination plus filtering parameters used by collection listings. */
export interface ListParams extends PageParams {
  filter?: string;
  orderBy?: string;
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
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra query parameters (the Google `alt`, `fields`, `key`, ... parameters). */
  query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://networksecurity.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (/[\r\n]/.test(value) || value.split("/").includes("..")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return value;
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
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

/** Query parameter bag accepted by every SDK method. */
type QueryBag = Record<string, QueryValue>;

/**
 * Typed client for the Network Security API.
 *
 * @example
 * const client = new NetworkSecurityClient({ headers: { Authorization: `Bearer ${token}` } });
 * const groups = await client.listAddressGroups("projects/p/locations/global");
 */
export class NetworkSecurityClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template and attach query parameters. */
  buildUrl(template: string, pathParams: Record<string, string> = {}, query: QueryBag = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${fillPath(template, pathParams)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, { ...query, ...options.query });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Adds items to an address group. */
  addAddressGroupItems(
    addressGroup: string,
    body: AddAddressGroupItemsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{addressGroup}:addItems", { addressGroup }, {}, body, options);
  }

  /** Clones items from one address group to another. */
  cloneAddressGroupItems(
    addressGroup: string,
    body: CloneAddressGroupItemsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{addressGroup}:cloneItems", { addressGroup }, {}, body, options);
  }

  /** Lists references of an address group. */
  listAddressGroupReferences(
    addressGroup: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAddressGroupReferencesResponse> {
    return this.call<ListAddressGroupReferencesResponse>(
      "GET",
      "/v1beta1/{addressGroup}:listReferences",
      { addressGroup },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Removes items from an address group. */
  removeAddressGroupItems(
    addressGroup: string,
    body: RemoveAddressGroupItemsRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("POST", "/v1beta1/{addressGroup}:removeItems", { addressGroup }, {}, body, options);
  }

  /** Deletes a single URL list. */
  deleteUrlList(name: string, params: { force?: boolean } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.call<Operation>("DELETE", "/v1beta1/{name}", { name }, { force: params.force }, undefined, options);
  }

  /** Gets details of a single URL list. */
  getUrlList(name: string, options: RequestOptions = {}): Promise<UrlList> {
    return this.call<UrlList>("GET", "/v1beta1/{name}", { name }, {}, undefined, options);
  }

  /** Updates the parameters of a single URL list. */
  patchUrlList(
    name: string,
    body: UrlList,
    params: { updateMask?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>("PATCH", "/v1beta1/{name}", { name }, { updateMask: params.updateMask }, body, options);
  }

  /** Lists information about the supported locations for this service. */
  listLocations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.call<ListLocationsResponse>(
      "GET",
      "/v1beta1/{name}/locations",
      { name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.call<ListOperationsResponse>(
      "GET",
      "/v1beta1/{name}/operations",
      { name },
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.call<Empty>("POST", "/v1beta1/{name}:cancel", { name }, {}, body, options);
  }

  /** Lists address groups in a given project and location. */
  listAddressGroups(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAddressGroupsResponse> {
    return this.call<ListAddressGroupsResponse>(
      "GET",
      "/v1beta1/{parent}/addressGroups",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new address group in a given project and location. */
  createAddressGroup(
    parent: string,
    body: AddressGroup,
    params: { addressGroupId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/addressGroups",
      { parent },
      { addressGroupId: params.addressGroupId, requestId: params.requestId },
      body,
      options
    );
  }

  /** Lists authorization policies in a given project and location. */
  listAuthorizationPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListAuthorizationPoliciesResponse> {
    return this.call<ListAuthorizationPoliciesResponse>(
      "GET",
      "/v1beta1/{parent}/authorizationPolicies",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new authorization policy in a given project and location. */
  createAuthorizationPolicy(
    parent: string,
    body: AuthorizationPolicy,
    params: { authorizationPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/authorizationPolicies",
      { parent },
      { authorizationPolicyId: params.authorizationPolicyId },
      body,
      options
    );
  }

  /** Lists client TLS policies in a given project and location. */
  listClientTlsPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListClientTlsPoliciesResponse> {
    return this.call<ListClientTlsPoliciesResponse>(
      "GET",
      "/v1beta1/{parent}/clientTlsPolicies",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new client TLS policy in a given project and location. */
  createClientTlsPolicy(
    parent: string,
    body: ClientTlsPolicy,
    params: { clientTlsPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/clientTlsPolicies",
      { parent },
      { clientTlsPolicyId: params.clientTlsPolicyId },
      body,
      options
    );
  }

  /** Lists firewall endpoint associations in a given project and location. */
  listFirewallEndpointAssociations(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListFirewallEndpointAssociationsResponse> {
    return this.call<ListFirewallEndpointAssociationsResponse>(
      "GET",
      "/v1beta1/{parent}/firewallEndpointAssociations",
      { parent },
      { filter: params.filter, orderBy: params.orderBy, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new firewall endpoint association in a given project and location. */
  createFirewallEndpointAssociation(
    parent: string,
    body: FirewallEndpointAssociation,
    params: { firewallEndpointAssociationId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/firewallEndpointAssociations",
      { parent },
      { firewallEndpointAssociationId: params.firewallEndpointAssociationId, requestId: params.requestId },
      body,
      options
    );
  }

  /** Lists firewall endpoints in a given project or organization and location. */
  listFirewallEndpoints(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListFirewallEndpointsResponse> {
    return this.call<ListFirewallEndpointsResponse>(
      "GET",
      "/v1beta1/{parent}/firewallEndpoints",
      { parent },
      { filter: params.filter, orderBy: params.orderBy, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new firewall endpoint in a given project or organization and location. */
  createFirewallEndpoint(
    parent: string,
    body: FirewallEndpoint,
    params: { firewallEndpointId?: string; requestId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/firewallEndpoints",
      { parent },
      { firewallEndpointId: params.firewallEndpointId, requestId: params.requestId },
      body,
      options
    );
  }

  /** Lists gateway security policies in a given project and location. */
  listGatewaySecurityPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListGatewaySecurityPoliciesResponse> {
    return this.call<ListGatewaySecurityPoliciesResponse>(
      "GET",
      "/v1beta1/{parent}/gatewaySecurityPolicies",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new gateway security policy in a given project and location. */
  createGatewaySecurityPolicy(
    parent: string,
    body: GatewaySecurityPolicy,
    params: { gatewaySecurityPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/gatewaySecurityPolicies",
      { parent },
      { gatewaySecurityPolicyId: params.gatewaySecurityPolicyId },
      body,
      options
    );
  }

  /** Lists gateway security policy rules in a given policy. */
  listGatewaySecurityPolicyRules(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListGatewaySecurityPolicyRulesResponse> {
    return this.call<ListGatewaySecurityPolicyRulesResponse>(
      "GET",
      "/v1beta1/{parent}/rules",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new gateway security policy rule in a given policy. */
  createGatewaySecurityPolicyRule(
    parent: string,
    body: GatewaySecurityPolicyRule,
    params: { gatewaySecurityPolicyRuleId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/rules",
      { parent },
      { gatewaySecurityPolicyRuleId: params.gatewaySecurityPolicyRuleId },
      body,
      options
    );
  }

  /** Lists security profile groups in a given organization and location. */
  listSecurityProfileGroups(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecurityProfileGroupsResponse> {
    return this.call<ListSecurityProfileGroupsResponse>(
      "GET",
      "/v1beta1/{parent}/securityProfileGroups",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new security profile group in a given organization and location. */
  createSecurityProfileGroup(
    parent: string,
    body: SecurityProfileGroup,
    params: { securityProfileGroupId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/securityProfileGroups",
      { parent },
      { securityProfileGroupId: params.securityProfileGroupId },
      body,
      options
    );
  }

  /** Lists security profiles in a given organization and location. */
  listSecurityProfiles(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecurityProfilesResponse> {
    return this.call<ListSecurityProfilesResponse>(
      "GET",
      "/v1beta1/{parent}/securityProfiles",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new security profile in a given organization and location. */
  createSecurityProfile(
    parent: string,
    body: SecurityProfile,
    params: { securityProfileId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/securityProfiles",
      { parent },
      { securityProfileId: params.securityProfileId },
      body,
      options
    );
  }

  /** Lists server TLS policies in a given project and location. */
  listServerTlsPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListServerTlsPoliciesResponse> {
    return this.call<ListServerTlsPoliciesResponse>(
      "GET",
      "/v1beta1/{parent}/serverTlsPolicies",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new server TLS policy in a given project and location. */
  createServerTlsPolicy(
    parent: string,
    body: ServerTlsPolicy,
    params: { serverTlsPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/serverTlsPolicies",
      { parent },
      { serverTlsPolicyId: params.serverTlsPolicyId },
      body,
      options
    );
  }

  /** Lists TLS inspection policies in a given project and location. */
  listTlsInspectionPolicies(
    parent: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListTlsInspectionPoliciesResponse> {
    return this.call<ListTlsInspectionPoliciesResponse>(
      "GET",
      "/v1beta1/{parent}/tlsInspectionPolicies",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new TLS inspection policy in a given project and location. */
  createTlsInspectionPolicy(
    parent: string,
    body: TlsInspectionPolicy,
    params: { tlsInspectionPolicyId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/tlsInspectionPolicies",
      { parent },
      { tlsInspectionPolicyId: params.tlsInspectionPolicyId },
      body,
      options
    );
  }

  /** Lists URL lists in a given project and location. */
  listUrlLists(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListUrlListsResponse> {
    return this.call<ListUrlListsResponse>(
      "GET",
      "/v1beta1/{parent}/urlLists",
      { parent },
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** Creates a new URL list in a given project and location. */
  createUrlList(
    parent: string,
    body: UrlList,
    params: { urlListId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.call<Operation>(
      "POST",
      "/v1beta1/{parent}/urlLists",
      { parent },
      { urlListId: params.urlListId },
      body,
      options
    );
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    params: { requestedPolicyVersion?: number } = {},
    options: RequestOptions = {}
  ): Promise<IamPolicy> {
    return this.call<IamPolicy>(
      "GET",
      "/v1beta1/{resource}:getIamPolicy",
      { resource },
      { "options.requestedPolicyVersion": params.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: RequestOptions = {}): Promise<IamPolicy> {
    return this.call<IamPolicy>("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {}, body, options);
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.call<TestIamPermissionsResponse>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      {},
      body,
      options
    );
  }
}

/** Convenience factory mirroring `new NetworkSecurityClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityClient {
  return new NetworkSecurityClient(options);
}
