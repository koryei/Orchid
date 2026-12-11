/**
 * Zero-dependency TypeScript SDK for the GKE Hub API (v1alpha).
 * Web Standards only: fetch, URL, URLSearchParams, Headers, AbortController.
 *
 * Every operation lives in one route table; the client binds a method per
 * route at construction time, so the runtime stays tiny while the public
 * surface (see {@link GkeHubApi}) stays fully typed.
 */
import { fillPath } from "./paths";
import { GkeHubApiError, sendRequest, type RetryAuth } from "./http";
import type {
  CancelOperationRequest,
  Empty,
  EndpointSpec,
  GkeHubClientConfig,
  JsonObject,
  ListLocationsResponse,
  ListOperationsResponse,
  Operation,
  Policy,
  QueryParams,
  RequestOptions,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  GenerateConnectManifestResponse,
  GenerateMembershipRBACRoleBindingYAMLResponse,
  ListAdminClusterMembershipsResponse,
  ListBoundMembershipsResponse,
  ListFeaturesResponse,
  ListFleetsResponse,
  ListMembershipBindingsResponse,
  ListMembershipsResponse,
  ListPermittedScopesResponse,
  ListScopeNamespacesResponse,
  ListScopeRBACRoleBindingsResponse,
  ListScopesResponse,
  ValidateCreateMembershipRequest,
  ValidateCreateMembershipResponse,
} from "./client-imports";

export { GkeHubApiError };
export * from "./types";
export * from "./responses";

export const DEFAULT_BASE_URL = "https://gkehub.googleapis.com";

function appendQuery(url: URL, query?: QueryParams): void {
  for (const [key, raw] of Object.entries(query ?? {})) {
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      if (value !== undefined && value !== null) url.searchParams.append(key, String(value));
    }
  }
}

// ---------------------------------------------------------------------------
// Route table: [verb, path, operationId suffix, client method name]
// ---------------------------------------------------------------------------

type Route = readonly [string, string, string, string];

type PathParams = Record<string, string>;

const API = "gkehub.projects.locations.";

const PREFIX = "/v1alpha";

const ROUTES: readonly Route[] = [
  ["GET", "/{name}", "scopes.rbacrolebindings.get", "getRbacrolebinding"],
  ["DELETE", "/{name}", "scopes.rbacrolebindings.delete", "deleteRbacrolebinding"],
  ["PATCH", "/{name}", "scopes.rbacrolebindings.patch", "patchRbacrolebinding"],
  ["GET", "/{name}/locations", "list", "listLocations"],
  ["GET", "/{name}/operations", "operations.list", "listOperations"],
  ["POST", "/{name}:cancel", "operations.cancel", "cancelOperation"],
  ["GET", "/{name}:generateConnectManifest", "memberships.generateConnectManifest", "generateConnectManifest"],
  ["GET", "/{parent}/bindings", "memberships.bindings.list", "listBindings"],
  ["POST", "/{parent}/bindings", "memberships.bindings.create", "createBinding"],
  ["GET", "/{parent}/features", "features.list", "listFeatures"],
  ["POST", "/{parent}/features", "features.create", "createFeature"],
  ["GET", "/{parent}/fleets", "fleets.list", "listFleets"],
  ["POST", "/{parent}/fleets", "fleets.create", "createFleet"],
  ["GET", "/{parent}/memberships", "memberships.list", "listMemberships"],
  ["POST", "/{parent}/memberships", "memberships.create", "createMembership"],
  ["GET", "/{parent}/memberships:listAdmin", "memberships.listAdmin", "listAdminMemberships"],
  ["POST", "/{parent}/memberships:validateCreate", "memberships.validateCreate", "validateCreateMembership"],
  ["GET", "/{parent}/namespaces", "scopes.namespaces.list", "listNamespaces"],
  ["POST", "/{parent}/namespaces", "scopes.namespaces.create", "createNamespace"],
  ["GET", "/{parent}/rbacrolebindings", "scopes.rbacrolebindings.list", "listRbacrolebindings"],
  ["POST", "/{parent}/rbacrolebindings", "scopes.rbacrolebindings.create", "createRbacrolebinding"],
  [
    "POST",
    "/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML",
    "memberships.rbacrolebindings.generateMembershipRBACRoleBindingYAML",
    "generateMembershipRbacRoleBindingYaml",
  ],
  ["GET", "/{parent}/scopes", "scopes.list", "listScopes"],
  ["POST", "/{parent}/scopes", "scopes.create", "createScope"],
  ["GET", "/{parent}/scopes:listPermitted", "scopes.listPermitted", "listPermittedScopes"],
  ["GET", "/{resource}:getIamPolicy", "scopes.getIamPolicy", "getIamPolicy"],
  ["POST", "/{resource}:setIamPolicy", "scopes.setIamPolicy", "setIamPolicy"],
  ["POST", "/{resource}:testIamPermissions", "scopes.testIamPermissions", "testIamPermissions"],
  ["GET", "/{scopeName}:listMemberships", "scopes.listMemberships", "listScopeMemberships"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, id]) => ({
  method,
  path: PREFIX + path,
  operationId: API + id,
}));

export type SdkEndpoint = EndpointSpec;

// ---------------------------------------------------------------------------
// Public API surface (types only: erased from the runtime)
// ---------------------------------------------------------------------------

export interface GkeHubApi {
  getRbacrolebinding(p: { name: string }, o?: RequestOptions): Promise<JsonObject>;
  deleteRbacrolebinding(p: { name: string }, o?: RequestOptions): Promise<Operation>;
  patchRbacrolebinding(p: { name: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listLocations(p: { name: string }, o?: RequestOptions): Promise<ListLocationsResponse>;
  listOperations(p: { name: string }, o?: RequestOptions): Promise<ListOperationsResponse>;
  cancelOperation(p: { name: string }, body: CancelOperationRequest, o?: RequestOptions): Promise<Empty>;
  generateConnectManifest(p: { name: string }, o?: RequestOptions): Promise<GenerateConnectManifestResponse>;
  listBindings(p: { parent: string }, o?: RequestOptions): Promise<ListMembershipBindingsResponse>;
  createBinding(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listFeatures(p: { parent: string }, o?: RequestOptions): Promise<ListFeaturesResponse>;
  createFeature(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listFleets(p: { parent: string }, o?: RequestOptions): Promise<ListFleetsResponse>;
  createFleet(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listMemberships(p: { parent: string }, o?: RequestOptions): Promise<ListMembershipsResponse>;
  createMembership(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listAdminMemberships(p: { parent: string }, o?: RequestOptions): Promise<ListAdminClusterMembershipsResponse>;
  validateCreateMembership(
    p: { parent: string },
    body: ValidateCreateMembershipRequest,
    o?: RequestOptions
  ): Promise<ValidateCreateMembershipResponse>;
  listNamespaces(p: { parent: string }, o?: RequestOptions): Promise<ListScopeNamespacesResponse>;
  createNamespace(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listRbacrolebindings(p: { parent: string }, o?: RequestOptions): Promise<ListScopeRBACRoleBindingsResponse>;
  createRbacrolebinding(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  generateMembershipRbacRoleBindingYaml(
    p: { parent: string },
    body: JsonObject,
    o?: RequestOptions
  ): Promise<GenerateMembershipRBACRoleBindingYAMLResponse>;
  listScopes(p: { parent: string }, o?: RequestOptions): Promise<ListScopesResponse>;
  createScope(p: { parent: string }, body: JsonObject, o?: RequestOptions): Promise<Operation>;
  listPermittedScopes(p: { parent: string }, o?: RequestOptions): Promise<ListPermittedScopesResponse>;
  listScopeMemberships(p: { scopeName: string }, o?: RequestOptions): Promise<ListBoundMembershipsResponse>;
  getIamPolicy(p: { resource: string }, o?: RequestOptions): Promise<Policy>;
  setIamPolicy(p: { resource: string }, body: SetIamPolicyRequest, o?: RequestOptions): Promise<Policy>;
  testIamPermissions(
    p: { resource: string },
    body: TestIamPermissionsRequest,
    o?: RequestOptions
  ): Promise<TestIamPermissionsResponse>;
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

type Handler = (
  params: PathParams,
  second?: JsonObject | RequestOptions,
  third?: RequestOptions
) => Promise<unknown>;

export interface GkeHubAuthConfig {
  auth?: RetryAuth;
}

/**
 * Thin client for the GKE Hub API v1alpha. Transport concerns (timeouts,
 * abort signals, retry with exponential backoff honouring `Retry-After`,
 * single-flight OAuth refresh on 401) live in `sendRequest`; the per-operation
 * methods are bound from {@link ROUTES}.
 */
export class GkeHubClient {
  private readonly base: string;
  private readonly headers: Record<string, string>;
  private readonly doFetch: typeof globalThis.fetch;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly auth: RetryAuth | undefined;

  constructor(config: GkeHubClientConfig & GkeHubAuthConfig = {}) {
    this.base = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.headers = { Accept: "application/json", ...config.headers };
    this.doFetch = config.fetch ?? globalThis.fetch;
    this.timeout = config.timeoutMs ?? 30000;
    this.retries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.auth = config.auth;

    const bound: Record<string, Handler> = {};
    for (const [verb, path, , name] of ROUTES) {
      const sendsBody = verb === "POST" || verb === "PATCH";
      bound[name] = (params, second, third) =>
        this.request(
          verb,
          fillPath(PREFIX + path, params),
          sendsBody ? (second as JsonObject | undefined) : undefined,
          sendsBody ? third : (second as RequestOptions | undefined)
        );
    }
    Object.assign(this, bound);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    appendQuery(url, query);
    return url.toString();
  }

  /** Executes one HTTP request with retries, timeouts and abort support. */
  request<T>(method: string, path: string, body?: JsonObject, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, options?.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    return sendRequest<T>({
      fetch: this.doFetch,
      url,
      method,
      payload,
      headers: { ...this.headers, ...options?.headers },
      timeoutMs: this.timeout,
      maxRetries: this.retries,
      signal: options?.signal ?? this.signal,
      auth: this.auth,
    });
  }
}

export interface GkeHubClient extends GkeHubApi {}

/** Creates a client with the given configuration. */
export function createClient(config: GkeHubClientConfig & GkeHubAuthConfig = {}): GkeHubClient {
  return new GkeHubClient(config);
}
