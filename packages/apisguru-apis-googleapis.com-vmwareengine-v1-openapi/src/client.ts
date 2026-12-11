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
 * The 43 operations are declared once in a compact route table that drives
 * both the typed method surface and {@link SDK_ENDPOINTS}, giving 100% parity
 * against `specs/valid/apisguru-apis-googleapis.com-vmwareengine-v1-openapi.json`
 * with no duplicated path strings in the bundle.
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
  query?: Q;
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

type Q = Record<string, string | number | boolean | undefined>;
/** `[methodName, httpMethod, pathTemplate, operationIdSuffix]`. */
type Route = readonly [string, string, string, string];

const RETRYABLE = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://vmwareengine.googleapis.com";
const PLACEHOLDER = /\{([^}]+)\}/g;
const SCOPE = "vmwareengine.projects.locations.";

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
  query?: Q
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
  if (url.origin !== base.origin || url.username || url.password) {
    throw new Error("Unsafe resolved URL");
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
  try {
    return JSON.parse(text);
  } catch {
    return text || undefined;
  }
}

function isRetryable(err: unknown): boolean {
  return err instanceof VmwareEngineApiError ? RETRYABLE.has(err.status) : err instanceof Error;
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
    if (this.token !== undefined || !this.getToken) {
      return this.token ?? this.cachedToken;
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
    const query: Q = {};
    for (const [key, value] of Object.entries(opts.query ?? {})) {
      if (!reserved.has(key) && !UNSAFE_KEYS.has(key)) {
        query[key] = value;
      }
    }
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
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
    for (const [key, value] of Object.entries({ ...this.headers, ...opts.headers })) {
      headers.set(guardHeaderName(key), guardHeaderValue(value));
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
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new VmwareEngineApiError(
        `HTTP ${response.status} for ${method} ${redactUrl(url)}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Binds a resource name to the single `{placeholder}` of a path template and
   * forwards the call to {@link VmwareEngineClient.request}.
   */
  call<T>(method: string, path: string, value: string, query?: Q, body?: unknown): Promise<T> {
    const name = path.slice(path.indexOf("{") + 1, path.indexOf("}"));
    return this.request<T>(method, path, { pathParams: { [name]: value }, query, body });
  }
}

/**
 * Typed method surface of {@link VmwareEngineClient}. The runtime
 * implementations are installed from {@link ROUTES}; these declarations are
 * erased at compile time, so they cost nothing in the bundle.
 */
export interface VmwareEngineClient {
  /** `DELETE /v1/{name}` - Deletes a `VmwareEngineNetwork` resource. */
  deleteVmwareEngineNetwork(
    name: string,
    query?: CommonQuery & { etag?: string; requestId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{name}` - Retrieves a `VmwareEngineNetwork` resource. */
  getVmwareEngineNetwork(name: string, query?: CommonQuery): Promise<VmwareEngineNetwork>;
  /** `PATCH /v1/{name}` - Modifies a `VmwareEngineNetwork` resource. */
  patchVmwareEngineNetwork(
    name: string,
    body: VmwareEngineNetwork,
    query?: MutationQuery & { updateMask?: string; validateOnly?: boolean }
  ): Promise<Operation>;
  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, query?: ListQuery): Promise<ListLocationsResponse>;
  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, query?: PageQuery & { filter?: string }): Promise<ListOperationsResponse>;
  /** `POST /v1/{name}:grant` - Grants DNS bind permission to a principal. */
  grantDnsBindPermission(
    name: string,
    body: GrantDnsBindPermissionRequest,
    query?: CommonQuery
  ): Promise<Operation>;
  /** `POST /v1/{name}:repair` - Retries a failed management DNS zone binding. */
  repairManagementDnsZoneBinding(
    name: string,
    body: RepairManagementDnsZoneBindingRequest,
    query?: CommonQuery
  ): Promise<Operation>;
  /** `POST /v1/{name}:revoke` - Revokes DNS bind permission from a principal. */
  revokeDnsBindPermission(
    name: string,
    body: RevokeDnsBindPermissionRequest,
    query?: CommonQuery
  ): Promise<Operation>;
  /** `POST /v1/{name}:undelete` - Restores a private cloud scheduled for deletion. */
  undeletePrivateCloud(
    name: string,
    body: UndeletePrivateCloudRequest,
    query?: CommonQuery
  ): Promise<Operation>;
  /** `GET /v1/{networkPolicy}:fetchExternalAddresses` - Lists external IPs of a network policy. */
  fetchNetworkPolicyExternalAddresses(
    networkPolicy: string,
    query?: PageQuery
  ): Promise<FetchNetworkPolicyExternalAddressesResponse>;
  /** `GET /v1/{parent}/clusters` - Lists clusters in a private cloud. */
  listClusters(parent: string, query?: ListQuery): Promise<ListClustersResponse>;
  /** `POST /v1/{parent}/clusters` - Creates a cluster in a private cloud. */
  createCluster(
    parent: string,
    body: Cluster,
    query?: MutationQuery & { clusterId?: string; validateOnly?: boolean }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/externalAccessRules` - Lists external access rules. */
  listExternalAccessRules(parent: string, query?: ListQuery): Promise<ListExternalAccessRulesResponse>;
  /** `POST /v1/{parent}/externalAccessRules` - Creates an external access rule. */
  createExternalAccessRule(
    parent: string,
    body: ExternalAccessRule,
    query?: MutationQuery & { externalAccessRuleId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/externalAddresses` - Lists external IP addresses. */
  listExternalAddresses(parent: string, query?: ListQuery): Promise<ListExternalAddressesResponse>;
  /** `POST /v1/{parent}/externalAddresses` - Creates an external IP address. */
  createExternalAddress(
    parent: string,
    body: ExternalAddress,
    query?: MutationQuery & { externalAddressId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/hcxActivationKeys` - Lists HCX activation keys. */
  listHcxActivationKeys(parent: string, query?: PageQuery): Promise<ListHcxActivationKeysResponse>;
  /** `POST /v1/{parent}/hcxActivationKeys` - Creates an HCX activation key. */
  createHcxActivationKey(
    parent: string,
    body: HcxActivationKey,
    query?: MutationQuery & { hcxActivationKeyId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/loggingServers` - Lists logging servers of a private cloud. */
  listLoggingServers(parent: string, query?: ListQuery): Promise<ListLoggingServersResponse>;
  /** `POST /v1/{parent}/loggingServers` - Creates a logging server. */
  createLoggingServer(
    parent: string,
    body: LoggingServer,
    query?: MutationQuery & { loggingServerId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/managementDnsZoneBindings` - Lists management DNS zone bindings. */
  listManagementDnsZoneBindings(
    parent: string,
    query?: ListQuery
  ): Promise<ListManagementDnsZoneBindingsResponse>;
  /** `POST /v1/{parent}/managementDnsZoneBindings` - Creates a management DNS zone binding. */
  createManagementDnsZoneBinding(
    parent: string,
    body: ManagementDnsZoneBinding,
    query?: MutationQuery & { managementDnsZoneBindingId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/networkPeerings` - Lists network peerings. */
  listNetworkPeerings(parent: string, query?: ListQuery): Promise<ListNetworkPeeringsResponse>;
  /** `POST /v1/{parent}/networkPeerings` - Creates a network peering. */
  createNetworkPeering(
    parent: string,
    body: NetworkPeering,
    query?: MutationQuery & { networkPeeringId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/networkPolicies` - Lists network policies. */
  listNetworkPolicies(parent: string, query?: ListQuery): Promise<ListNetworkPoliciesResponse>;
  /** `POST /v1/{parent}/networkPolicies` - Creates a network policy. */
  createNetworkPolicy(
    parent: string,
    body: NetworkPolicy,
    query?: MutationQuery & { networkPolicyId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/nodeTypes` - Lists node types. */
  listNodeTypes(parent: string, query?: PageQuery & { filter?: string }): Promise<ListNodeTypesResponse>;
  /** `GET /v1/{parent}/nodes` - Lists nodes in a cluster. */
  listNodes(parent: string, query?: PageQuery): Promise<ListNodesResponse>;
  /** `GET /v1/{parent}/peeringRoutes` - Lists peering routes of a private connection. */
  listPeeringRoutes(
    parent: string,
    query?: PageQuery
  ): Promise<ListPrivateConnectionPeeringRoutesResponse>;
  /** `GET /v1/{parent}/privateConnections` - Lists private connections. */
  listPrivateConnections(parent: string, query?: ListQuery): Promise<ListPrivateConnectionsResponse>;
  /** `POST /v1/{parent}/privateConnections` - Creates a private connection. */
  createPrivateConnection(
    parent: string,
    body: PrivateConnection,
    query?: MutationQuery & { privateConnectionId?: string }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/privateClouds` - Lists private clouds. */
  listPrivateClouds(parent: string, query?: ListQuery): Promise<ListPrivateCloudsResponse>;
  /** `POST /v1/{parent}/privateClouds` - Creates a private cloud. */
  createPrivateCloud(
    parent: string,
    body: PrivateCloud,
    query?: MutationQuery & { privateCloudId?: string; validateOnly?: boolean }
  ): Promise<Operation>;
  /** `GET /v1/{parent}/subnets` - Lists subnets of a private cloud. */
  listSubnets(parent: string, query?: PageQuery): Promise<ListSubnetsResponse>;
  /** `GET /v1/{parent}/vmwareEngineNetworks` - Lists VMware Engine networks. */
  listVmwareEngineNetworks(parent: string, query?: ListQuery): Promise<ListVmwareEngineNetworksResponse>;
  /** `POST /v1/{parent}/vmwareEngineNetworks` - Creates a VMware Engine network. */
  createVmwareEngineNetwork(
    parent: string,
    body: VmwareEngineNetwork,
    query?: MutationQuery & { vmwareEngineNetworkId?: string }
  ): Promise<Operation>;
  /** `POST /v1/{privateCloud}:resetNsxCredentials` - Resets NSX credentials. */
  resetNsxCredentials(
    privateCloud: string,
    body: ResetNsxCredentialsRequest,
    query?: CommonQuery
  ): Promise<Operation>;
  /** `POST /v1/{privateCloud}:resetVcenterCredentials` - Resets vCenter credentials. */
  resetVcenterCredentials(
    privateCloud: string,
    body: ResetVcenterCredentialsRequest,
    query?: CommonQuery
  ): Promise<Operation>;
  /** `GET /v1/{privateCloud}:showNsxCredentials` - Shows NSX credentials. */
  showNsxCredentials(privateCloud: string, query?: CommonQuery): Promise<Credentials>;
  /** `GET /v1/{privateCloud}:showVcenterCredentials` - Shows vCenter credentials. */
  showVcenterCredentials(
    privateCloud: string,
    query?: CommonQuery & { username?: string }
  ): Promise<Credentials>;
  /** `GET /v1/{resource}:getIamPolicy` - Gets the IAM policy of a resource. */
  getIamPolicy(
    resource: string,
    query?: CommonQuery & { "options.requestedPolicyVersion"?: number }
  ): Promise<Policy>;
  /** `POST /v1/{resource}:setIamPolicy` - Replaces the IAM policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, query?: CommonQuery): Promise<Policy>;
  /** `POST /v1/{resource}:testIamPermissions` - Tests caller permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    query?: CommonQuery
  ): Promise<TestIamPermissionsResponse>;
}

/**
 * Every operation of the API: `[methodName, httpMethod, pathTemplate,
 * operationIdSuffix]`. This single table is the source of truth for both the
 * client methods and {@link SDK_ENDPOINTS}.
 */
const ROUTES: readonly Route[] = [
  ["deleteVmwareEngineNetwork", "DELETE", "/v1/{name}", "vmwareEngineNetworks.delete"],
  ["getVmwareEngineNetwork", "GET", "/v1/{name}", "vmwareEngineNetworks.get"],
  ["patchVmwareEngineNetwork", "PATCH", "/v1/{name}", "vmwareEngineNetworks.patch"],
  ["listLocations", "GET", "/v1/{name}/locations", "list"],
  ["listOperations", "GET", "/v1/{name}/operations", "operations.list"],
  ["grantDnsBindPermission", "POST", "/v1/{name}:grant", "dnsBindPermission.grant"],
  ["repairManagementDnsZoneBinding", "POST", "/v1/{name}:repair", "privateClouds.managementDnsZoneBindings.repair"],
  ["revokeDnsBindPermission", "POST", "/v1/{name}:revoke", "dnsBindPermission.revoke"],
  ["undeletePrivateCloud", "POST", "/v1/{name}:undelete", "privateClouds.undelete"],
  ["fetchNetworkPolicyExternalAddresses", "GET", "/v1/{networkPolicy}:fetchExternalAddresses", "networkPolicies.fetchExternalAddresses"],
  ["listClusters", "GET", "/v1/{parent}/clusters", "privateClouds.clusters.list"],
  ["createCluster", "POST", "/v1/{parent}/clusters", "privateClouds.clusters.create"],
  ["listExternalAccessRules", "GET", "/v1/{parent}/externalAccessRules", "networkPolicies.externalAccessRules.list"],
  ["createExternalAccessRule", "POST", "/v1/{parent}/externalAccessRules", "networkPolicies.externalAccessRules.create"],
  ["listExternalAddresses", "GET", "/v1/{parent}/externalAddresses", "privateClouds.externalAddresses.list"],
  ["createExternalAddress", "POST", "/v1/{parent}/externalAddresses", "privateClouds.externalAddresses.create"],
  ["listHcxActivationKeys", "GET", "/v1/{parent}/hcxActivationKeys", "privateClouds.hcxActivationKeys.list"],
  ["createHcxActivationKey", "POST", "/v1/{parent}/hcxActivationKeys", "privateClouds.hcxActivationKeys.create"],
  ["listLoggingServers", "GET", "/v1/{parent}/loggingServers", "privateClouds.loggingServers.list"],
  ["createLoggingServer", "POST", "/v1/{parent}/loggingServers", "privateClouds.loggingServers.create"],
  ["listManagementDnsZoneBindings", "GET", "/v1/{parent}/managementDnsZoneBindings", "privateClouds.managementDnsZoneBindings.list"],
  ["createManagementDnsZoneBinding", "POST", "/v1/{parent}/managementDnsZoneBindings", "privateClouds.managementDnsZoneBindings.create"],
  ["listNetworkPeerings", "GET", "/v1/{parent}/networkPeerings", "networkPeerings.list"],
  ["createNetworkPeering", "POST", "/v1/{parent}/networkPeerings", "networkPeerings.create"],
  ["listNetworkPolicies", "GET", "/v1/{parent}/networkPolicies", "networkPolicies.list"],
  ["createNetworkPolicy", "POST", "/v1/{parent}/networkPolicies", "networkPolicies.create"],
  ["listNodeTypes", "GET", "/v1/{parent}/nodeTypes", "nodeTypes.list"],
  ["listNodes", "GET", "/v1/{parent}/nodes", "privateClouds.clusters.nodes.list"],
  ["listPeeringRoutes", "GET", "/v1/{parent}/peeringRoutes", "privateConnections.peeringRoutes.list"],
  ["listPrivateClouds", "GET", "/v1/{parent}/privateClouds", "privateClouds.list"],
  ["createPrivateCloud", "POST", "/v1/{parent}/privateClouds", "privateClouds.create"],
  ["listPrivateConnections", "GET", "/v1/{parent}/privateConnections", "privateConnections.list"],
  ["createPrivateConnection", "POST", "/v1/{parent}/privateConnections", "privateConnections.create"],
  ["listSubnets", "GET", "/v1/{parent}/subnets", "privateClouds.subnets.list"],
  ["listVmwareEngineNetworks", "GET", "/v1/{parent}/vmwareEngineNetworks", "vmwareEngineNetworks.list"],
  ["createVmwareEngineNetwork", "POST", "/v1/{parent}/vmwareEngineNetworks", "vmwareEngineNetworks.create"],
  ["resetNsxCredentials", "POST", "/v1/{privateCloud}:resetNsxCredentials", "privateClouds.resetNsxCredentials"],
  ["resetVcenterCredentials", "POST", "/v1/{privateCloud}:resetVcenterCredentials", "privateClouds.resetVcenterCredentials"],
  ["showNsxCredentials", "GET", "/v1/{privateCloud}:showNsxCredentials", "privateClouds.showNsxCredentials"],
  ["showVcenterCredentials", "GET", "/v1/{privateCloud}:showVcenterCredentials", "privateClouds.showVcenterCredentials"],
  ["getIamPolicy", "GET", "/v1/{resource}:getIamPolicy", "privateClouds.hcxActivationKeys.getIamPolicy"],
  ["setIamPolicy", "POST", "/v1/{resource}:setIamPolicy", "privateClouds.hcxActivationKeys.setIamPolicy"],
  ["testIamPermissions", "POST", "/v1/{resource}:testIamPermissions", "privateClouds.hcxActivationKeys.testIamPermissions"],
];

const proto = VmwareEngineClient.prototype as unknown as Record<string, unknown>;
for (const [name, method, path] of ROUTES) {
  const hasBody = method === "POST" || method === "PATCH";
  proto[name] = function (
    this: VmwareEngineClient,
    value: string,
    first?: unknown,
    second?: unknown
  ): Promise<unknown> {
    return hasBody
      ? this.call(method, path, value, second as Q | undefined, first)
      : this.call(method, path, value, first as Q | undefined);
  };
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([, method, path, operationId]) => ({
  method,
  path,
  operationId: SCOPE + operationId,
}));
