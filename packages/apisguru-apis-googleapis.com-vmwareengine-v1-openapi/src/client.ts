/**
 * Zero-dependency TypeScript SDK for the Google VMware Engine API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every untrusted input (path parameters, query values, headers, JSON bodies)
 * passes through the guards in `./security` before any I/O happens, so origin
 * override, path traversal, prototype pollution, CRLF injection and token
 * leakage are rejected at the boundary.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-vmwareengine-v1-openapi.json`.
 */
import type {
  Cluster,
  Credentials,
  ExternalAccessRule,
  ExternalAddress,
  FetchNetworkPolicyExternalAddressesResponse,
  GrantDnsBindPermissionRequest,
  HcxActivationKey,
  ListClustersResponse,
  ListExternalAccessRulesResponse,
  ListExternalAddressesResponse,
  ListHcxActivationKeysResponse,
  ListLocationsResponse,
  ListLoggingServersResponse,
  ListManagementDnsZoneBindingsResponse,
  ListNetworkPeeringsResponse,
  ListNetworkPoliciesResponse,
  ListNodesResponse,
  ListNodeTypesResponse,
  ListOperationsResponse,
  ListPrivateConnectionPeeringRoutesResponse,
  ListPrivateCloudsResponse,
  ListPrivateConnectionsResponse,
  ListSubnetsResponse,
  ListVmwareEngineNetworksResponse,
  LoggingServer,
  ManagementDnsZoneBinding,
  NetworkPeering,
  NetworkPolicy,
  Operation,
  Policy,
  PrivateCloud,
  PrivateConnection,
  RepairManagementDnsZoneBindingRequest,
  ResetNsxCredentialsRequest,
  ResetVcenterCredentialsRequest,
  RevokeDnsBindPermissionRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  UndeletePrivateCloudRequest,
  VmwareEngineNetwork,
} from "./types";
import {
  UNSAFE_KEYS,
  assertSafeInput,
  encodePathValue,
  guardHeaderName,
  guardHeaderValue,
  redactUrl,
  resolveBaseUrl,
} from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every Google API v1 operation. */
export type CommonQuery = {
  "$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
};

/** A paginated listing request. */
export type PageQuery = CommonQuery & { pageSize?: number; pageToken?: string };

/** A filterable, sortable listing request. */
export type ListQuery = PageQuery & { filter?: string; orderBy?: string };

/** A mutating request carrying an idempotency key. */
export type MutationQuery = CommonQuery & { requestId?: string };

/** Configuration for {@link VmwareEngineClient}. */
export interface VmwareEngineClientOptions {
  /** API root, defaults to `https://vmwareengine.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth2 bearer token. */
  token?: string;
  /** API key, sent as the `key` query parameter when no explicit key is given. */
  apiKey?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class VmwareEngineApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VmwareEngineApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://vmwareengine.googleapis.com";
const PLACEHOLDER = /\{([^}]+)\}/g;

/** Returns the names of every `{placeholder}` used by a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(PLACEHOLDER)].map((match) => String(match[1]));
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal) and any query
 * key that could pollute an object prototype.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = resolveBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(PLACEHOLDER, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Resolved URL must not embed credentials");
  }
  if (query) {
    assertSafeInput(query);
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof VmwareEngineApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google VMware Engine API v1. */
export class VmwareEngineClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly apiKey?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private cachedToken?: string;
  private inflightToken?: Promise<string | undefined>;

  constructor(options: VmwareEngineClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /**
   * Resolves the bearer token, coalescing concurrent callers onto a single
   * in-flight refresh so parallel requests cannot race the token endpoint.
   */
  private async bearerToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return this.cachedToken;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const refresh = Promise.resolve()
      .then(() => this.getToken?.())
      .then((token) => {
        this.cachedToken = token;
        return token;
      })
      .finally(() => {
        this.inflightToken = undefined;
      });
    this.inflightToken = refresh;
    return refresh;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const reserved = new Set(pathParamNames(pathTemplate));
    const query: Record<string, string | number | boolean | undefined> = {};
    for (const [key, value] of Object.entries(opts.query ?? {})) {
      if (!reserved.has(key) && !UNSAFE_KEYS.has(key)) {
        query[key] = value;
      }
    }
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    if (opts.body !== undefined) {
      assertSafeInput(opts.body);
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof VmwareEngineApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(guardHeaderName(key), guardHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(guardHeaderName(key), guardHeaderValue(value));
      }
    }
    const bearer = await this.bearerToken();
    if (bearer) {
      headers.set("Authorization", guardHeaderValue(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const safeUrl = redactUrl(url);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new VmwareEngineApiError(`HTTP ${response.status} for ${method} ${safeUrl}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- generic resource endpoints (path /v1/{name}) -----------------------

  /** `DELETE /v1/{name}` - Deletes a `VmwareEngineNetwork` resource. */
  deleteVmwareEngineNetwork(
    name: string,
    query?: CommonQuery & { etag?: string; requestId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}` - Retrieves a `VmwareEngineNetwork` resource. */
  getVmwareEngineNetwork(name: string, query?: CommonQuery): Promise<VmwareEngineNetwork> {
    return this.request<VmwareEngineNetwork>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1/{name}` - Modifies a `VmwareEngineNetwork` resource. */
  patchVmwareEngineNetwork(
    name: string,
    body: VmwareEngineNetwork,
    query?: MutationQuery & { updateMask?: string; validateOnly?: boolean }
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { pathParams: { name }, body, query });
  }

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, query?: ListQuery): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, query?: PageQuery & { filter?: string }): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", { pathParams: { name }, query });
  }

  // ---- DNS bind permission and management DNS zone bindings --------------

  /** `POST /v1/{name}:grant` - Grants DNS bind permission to a principal. */
  grantDnsBindPermission(name: string, body: GrantDnsBindPermissionRequest, query?: CommonQuery): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:grant", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:repair` - Retries a failed management DNS zone binding. */
  repairManagementDnsZoneBinding(
    name: string,
    body: RepairManagementDnsZoneBindingRequest,
    query?: CommonQuery
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:repair", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:revoke` - Revokes DNS bind permission from a principal. */
  revokeDnsBindPermission(name: string, body: RevokeDnsBindPermissionRequest, query?: CommonQuery): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:revoke", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:undelete` - Restores a private cloud scheduled for deletion. */
  undeletePrivateCloud(name: string, body: UndeletePrivateCloudRequest, query?: CommonQuery): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:undelete", { pathParams: { name }, body, query });
  }

  // ---- network policies ---------------------------------------------------

  /** `GET /v1/{networkPolicy}:fetchExternalAddresses` - Lists external IPs of a network policy. */
  fetchNetworkPolicyExternalAddresses(
    networkPolicy: string,
    query?: PageQuery
  ): Promise<FetchNetworkPolicyExternalAddressesResponse> {
    return this.request<FetchNetworkPolicyExternalAddressesResponse>(
      "GET",
      "/v1/{networkPolicy}:fetchExternalAddresses",
      { pathParams: { networkPolicy }, query }
    );
  }

  // ---- clusters -----------------------------------------------------------

  /** `GET /v1/{parent}/clusters` - Lists clusters in a private cloud. */
  listClusters(parent: string, query?: ListQuery): Promise<ListClustersResponse> {
    return this.request<ListClustersResponse>("GET", "/v1/{parent}/clusters", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/clusters` - Creates a cluster in a private cloud. */
  createCluster(
    parent: string,
    body: Cluster,
    query?: MutationQuery & { clusterId?: string; validateOnly?: boolean }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/clusters", { pathParams: { parent }, body, query });
  }

  // ---- external access rules ---------------------------------------------

  /** `GET /v1/{parent}/externalAccessRules` - Lists external access rules. */
  listExternalAccessRules(parent: string, query?: ListQuery): Promise<ListExternalAccessRulesResponse> {
    return this.request<ListExternalAccessRulesResponse>("GET", "/v1/{parent}/externalAccessRules", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/externalAccessRules` - Creates an external access rule. */
  createExternalAccessRule(
    parent: string,
    body: ExternalAccessRule,
    query?: MutationQuery & { externalAccessRuleId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/externalAccessRules", {
      pathParams: { parent },
      body,
      query,
    });
  }

  // ---- external addresses -------------------------------------------------

  /** `GET /v1/{parent}/externalAddresses` - Lists external IP addresses. */
  listExternalAddresses(parent: string, query?: ListQuery): Promise<ListExternalAddressesResponse> {
    return this.request<ListExternalAddressesResponse>("GET", "/v1/{parent}/externalAddresses", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/externalAddresses` - Creates an external IP address. */
  createExternalAddress(
    parent: string,
    body: ExternalAddress,
    query?: MutationQuery & { externalAddressId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/externalAddresses", { pathParams: { parent }, body, query });
  }

  // ---- HCX activation keys -----------------------------------------------

  /** `GET /v1/{parent}/hcxActivationKeys` - Lists HCX activation keys. */
  listHcxActivationKeys(parent: string, query?: PageQuery): Promise<ListHcxActivationKeysResponse> {
    return this.request<ListHcxActivationKeysResponse>("GET", "/v1/{parent}/hcxActivationKeys", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/hcxActivationKeys` - Creates an HCX activation key. */
  createHcxActivationKey(
    parent: string,
    body: HcxActivationKey,
    query?: MutationQuery & { hcxActivationKeyId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/hcxActivationKeys", {
      pathParams: { parent },
      body,
      query,
    });
  }

  // ---- logging servers ----------------------------------------------------

  /** `GET /v1/{parent}/loggingServers` - Lists logging servers of a private cloud. */
  listLoggingServers(parent: string, query?: ListQuery): Promise<ListLoggingServersResponse> {
    return this.request<ListLoggingServersResponse>("GET", "/v1/{parent}/loggingServers", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/loggingServers` - Creates a logging server. */
  createLoggingServer(
    parent: string,
    body: LoggingServer,
    query?: MutationQuery & { loggingServerId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/loggingServers", { pathParams: { parent }, body, query });
  }

  // ---- management DNS zone bindings --------------------------------------

  /** `GET /v1/{parent}/managementDnsZoneBindings` - Lists management DNS zone bindings. */
  listManagementDnsZoneBindings(parent: string, query?: ListQuery): Promise<ListManagementDnsZoneBindingsResponse> {
    return this.request<ListManagementDnsZoneBindingsResponse>("GET", "/v1/{parent}/managementDnsZoneBindings", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/managementDnsZoneBindings` - Creates a management DNS zone binding. */
  createManagementDnsZoneBinding(
    parent: string,
    body: ManagementDnsZoneBinding,
    query?: MutationQuery & { managementDnsZoneBindingId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/managementDnsZoneBindings", {
      pathParams: { parent },
      body,
      query,
    });
  }

  // ---- network peerings ---------------------------------------------------

  /** `GET /v1/{parent}/networkPeerings` - Lists network peerings. */
  listNetworkPeerings(parent: string, query?: ListQuery): Promise<ListNetworkPeeringsResponse> {
    return this.request<ListNetworkPeeringsResponse>("GET", "/v1/{parent}/networkPeerings", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/networkPeerings` - Creates a network peering. */
  createNetworkPeering(
    parent: string,
    body: NetworkPeering,
    query?: MutationQuery & { networkPeeringId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/networkPeerings", { pathParams: { parent }, body, query });
  }

  // ---- network policies ---------------------------------------------------

  /** `GET /v1/{parent}/networkPolicies` - Lists network policies. */
  listNetworkPolicies(parent: string, query?: ListQuery): Promise<ListNetworkPoliciesResponse> {
    return this.request<ListNetworkPoliciesResponse>("GET", "/v1/{parent}/networkPolicies", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/networkPolicies` - Creates a network policy. */
  createNetworkPolicy(
    parent: string,
    body: NetworkPolicy,
    query?: MutationQuery & { networkPolicyId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/networkPolicies", { pathParams: { parent }, body, query });
  }

  // ---- node types and nodes ----------------------------------------------

  /** `GET /v1/{parent}/nodeTypes` - Lists node types. */
  listNodeTypes(parent: string, query?: PageQuery & { filter?: string }): Promise<ListNodeTypesResponse> {
    return this.request<ListNodeTypesResponse>("GET", "/v1/{parent}/nodeTypes", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/nodes` - Lists nodes in a cluster. */
  listNodes(parent: string, query?: PageQuery): Promise<ListNodesResponse> {
    return this.request<ListNodesResponse>("GET", "/v1/{parent}/nodes", { pathParams: { parent }, query });
  }

  // ---- private connections ----------------------------------------------

  /** `GET /v1/{parent}/peeringRoutes` - Lists peering routes of a private connection. */
  listPeeringRoutes(parent: string, query?: PageQuery): Promise<ListPrivateConnectionPeeringRoutesResponse> {
    return this.request<ListPrivateConnectionPeeringRoutesResponse>("GET", "/v1/{parent}/peeringRoutes", {
      pathParams: { parent },
      query,
    });
  }

  /** `GET /v1/{parent}/privateConnections` - Lists private connections. */
  listPrivateConnections(parent: string, query?: ListQuery): Promise<ListPrivateConnectionsResponse> {
    return this.request<ListPrivateConnectionsResponse>("GET", "/v1/{parent}/privateConnections", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/privateConnections` - Creates a private connection. */
  createPrivateConnection(
    parent: string,
    body: PrivateConnection,
    query?: MutationQuery & { privateConnectionId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/privateConnections", {
      pathParams: { parent },
      body,
      query,
    });
  }

  // ---- private clouds ----------------------------------------------------

  /** `GET /v1/{parent}/privateClouds` - Lists private clouds. */
  listPrivateClouds(parent: string, query?: ListQuery): Promise<ListPrivateCloudsResponse> {
    return this.request<ListPrivateCloudsResponse>("GET", "/v1/{parent}/privateClouds", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/privateClouds` - Creates a private cloud. */
  createPrivateCloud(
    parent: string,
    body: PrivateCloud,
    query?: MutationQuery & { privateCloudId?: string; validateOnly?: boolean }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/privateClouds", { pathParams: { parent }, body, query });
  }

  // ---- subnets ------------------------------------------------------------

  /** `GET /v1/{parent}/subnets` - Lists subnets of a private cloud. */
  listSubnets(parent: string, query?: PageQuery): Promise<ListSubnetsResponse> {
    return this.request<ListSubnetsResponse>("GET", "/v1/{parent}/subnets", { pathParams: { parent }, query });
  }

  // ---- VMware Engine networks -------------------------------------------

  /** `GET /v1/{parent}/vmwareEngineNetworks` - Lists VMware Engine networks. */
  listVmwareEngineNetworks(parent: string, query?: ListQuery): Promise<ListVmwareEngineNetworksResponse> {
    return this.request<ListVmwareEngineNetworksResponse>("GET", "/v1/{parent}/vmwareEngineNetworks", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/vmwareEngineNetworks` - Creates a VMware Engine network. */
  createVmwareEngineNetwork(
    parent: string,
    body: VmwareEngineNetwork,
    query?: MutationQuery & { vmwareEngineNetworkId?: string }
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/vmwareEngineNetworks", {
      pathParams: { parent },
      body,
      query,
    });
  }

  // ---- private cloud credentials ----------------------------------------

  /** `POST /v1/{privateCloud}:resetNsxCredentials` - Resets NSX credentials. */
  resetNsxCredentials(privateCloud: string, body: ResetNsxCredentialsRequest, query?: CommonQuery): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{privateCloud}:resetNsxCredentials", {
      pathParams: { privateCloud },
      body,
      query,
    });
  }

  /** `POST /v1/{privateCloud}:resetVcenterCredentials` - Resets vCenter credentials. */
  resetVcenterCredentials(
    privateCloud: string,
    body: ResetVcenterCredentialsRequest,
    query?: CommonQuery
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{privateCloud}:resetVcenterCredentials", {
      pathParams: { privateCloud },
      body,
      query,
    });
  }

  /** `GET /v1/{privateCloud}:showNsxCredentials` - Shows NSX credentials. */
  showNsxCredentials(privateCloud: string, query?: CommonQuery): Promise<Credentials> {
    return this.request<Credentials>("GET", "/v1/{privateCloud}:showNsxCredentials", {
      pathParams: { privateCloud },
      query,
    });
  }

  /** `GET /v1/{privateCloud}:showVcenterCredentials` - Shows vCenter credentials. */
  showVcenterCredentials(privateCloud: string, query?: CommonQuery & { username?: string }): Promise<Credentials> {
    return this.request<Credentials>("GET", "/v1/{privateCloud}:showVcenterCredentials", {
      pathParams: { privateCloud },
      query,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the IAM policy of a resource. */
  getIamPolicy(resource: string, query?: CommonQuery & { "options.requestedPolicyVersion"?: number }): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, query });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Replaces the IAM policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, query?: CommonQuery): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, body, query });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Tests caller permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    query?: CommonQuery
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
      query,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "vmwareengine.projects.locations.vmwareEngineNetworks.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "vmwareengine.projects.locations.vmwareEngineNetworks.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "vmwareengine.projects.locations.vmwareEngineNetworks.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "vmwareengine.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "vmwareengine.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:grant", operationId: "vmwareengine.projects.locations.dnsBindPermission.grant" },
  { method: "POST", path: "/v1/{name}:repair", operationId: "vmwareengine.projects.locations.privateClouds.managementDnsZoneBindings.repair" },
  { method: "POST", path: "/v1/{name}:revoke", operationId: "vmwareengine.projects.locations.dnsBindPermission.revoke" },
  { method: "POST", path: "/v1/{name}:undelete", operationId: "vmwareengine.projects.locations.privateClouds.undelete" },
  { method: "GET", path: "/v1/{networkPolicy}:fetchExternalAddresses", operationId: "vmwareengine.projects.locations.networkPolicies.fetchExternalAddresses" },
  { method: "GET", path: "/v1/{parent}/clusters", operationId: "vmwareengine.projects.locations.privateClouds.clusters.list" },
  { method: "POST", path: "/v1/{parent}/clusters", operationId: "vmwareengine.projects.locations.privateClouds.clusters.create" },
  { method: "GET", path: "/v1/{parent}/externalAccessRules", operationId: "vmwareengine.projects.locations.networkPolicies.externalAccessRules.list" },
  { method: "POST", path: "/v1/{parent}/externalAccessRules", operationId: "vmwareengine.projects.locations.networkPolicies.externalAccessRules.create" },
  { method: "GET", path: "/v1/{parent}/externalAddresses", operationId: "vmwareengine.projects.locations.privateClouds.externalAddresses.list" },
  { method: "POST", path: "/v1/{parent}/externalAddresses", operationId: "vmwareengine.projects.locations.privateClouds.externalAddresses.create" },
  { method: "GET", path: "/v1/{parent}/hcxActivationKeys", operationId: "vmwareengine.projects.locations.privateClouds.hcxActivationKeys.list" },
  { method: "POST", path: "/v1/{parent}/hcxActivationKeys", operationId: "vmwareengine.projects.locations.privateClouds.hcxActivationKeys.create" },
  { method: "GET", path: "/v1/{parent}/loggingServers", operationId: "vmwareengine.projects.locations.privateClouds.loggingServers.list" },
  { method: "POST", path: "/v1/{parent}/loggingServers", operationId: "vmwareengine.projects.locations.privateClouds.loggingServers.create" },
  { method: "GET", path: "/v1/{parent}/managementDnsZoneBindings", operationId: "vmwareengine.projects.locations.privateClouds.managementDnsZoneBindings.list" },
  { method: "POST", path: "/v1/{parent}/managementDnsZoneBindings", operationId: "vmwareengine.projects.locations.privateClouds.managementDnsZoneBindings.create" },
  { method: "GET", path: "/v1/{parent}/networkPeerings", operationId: "vmwareengine.projects.locations.networkPeerings.list" },
  { method: "POST", path: "/v1/{parent}/networkPeerings", operationId: "vmwareengine.projects.locations.networkPeerings.create" },
  { method: "GET", path: "/v1/{parent}/networkPolicies", operationId: "vmwareengine.projects.locations.networkPolicies.list" },
  { method: "POST", path: "/v1/{parent}/networkPolicies", operationId: "vmwareengine.projects.locations.networkPolicies.create" },
  { method: "GET", path: "/v1/{parent}/nodeTypes", operationId: "vmwareengine.projects.locations.nodeTypes.list" },
  { method: "GET", path: "/v1/{parent}/nodes", operationId: "vmwareengine.projects.locations.privateClouds.clusters.nodes.list" },
  { method: "GET", path: "/v1/{parent}/peeringRoutes", operationId: "vmwareengine.projects.locations.privateConnections.peeringRoutes.list" },
  { method: "GET", path: "/v1/{parent}/privateClouds", operationId: "vmwareengine.projects.locations.privateClouds.list" },
  { method: "POST", path: "/v1/{parent}/privateClouds", operationId: "vmwareengine.projects.locations.privateClouds.create" },
  { method: "GET", path: "/v1/{parent}/privateConnections", operationId: "vmwareengine.projects.locations.privateConnections.list" },
  { method: "POST", path: "/v1/{parent}/privateConnections", operationId: "vmwareengine.projects.locations.privateConnections.create" },
  { method: "GET", path: "/v1/{parent}/subnets", operationId: "vmwareengine.projects.locations.privateClouds.subnets.list" },
  { method: "GET", path: "/v1/{parent}/vmwareEngineNetworks", operationId: "vmwareengine.projects.locations.vmwareEngineNetworks.list" },
  { method: "POST", path: "/v1/{parent}/vmwareEngineNetworks", operationId: "vmwareengine.projects.locations.vmwareEngineNetworks.create" },
  { method: "POST", path: "/v1/{privateCloud}:resetNsxCredentials", operationId: "vmwareengine.projects.locations.privateClouds.resetNsxCredentials" },
  { method: "POST", path: "/v1/{privateCloud}:resetVcenterCredentials", operationId: "vmwareengine.projects.locations.privateClouds.resetVcenterCredentials" },
  { method: "GET", path: "/v1/{privateCloud}:showNsxCredentials", operationId: "vmwareengine.projects.locations.privateClouds.showNsxCredentials" },
  { method: "GET", path: "/v1/{privateCloud}:showVcenterCredentials", operationId: "vmwareengine.projects.locations.privateClouds.showVcenterCredentials" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "vmwareengine.projects.locations.privateClouds.hcxActivationKeys.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "vmwareengine.projects.locations.privateClouds.hcxActivationKeys.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "vmwareengine.projects.locations.privateClouds.hcxActivationKeys.testIamPermissions" },
];
