/**
 * Zero-dependency TypeScript SDK for the GKE Hub API (v1alpha).
 * Web Standards only: fetch, URL, URLSearchParams, Headers, AbortController.
 *
 * Every operation lives in one route table; the client binds a method per
 * route at construction time, so the runtime stays tiny while the public
 * surface (see {@link GkeHubApi}) stays fully typed.
 */
import { fillPath } from "./paths";

export interface JsonObject {
  [key: string]: unknown;
}

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = Record<string, QueryValue | QueryValue[]>;

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface GkeHubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

export class GkeHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GkeHubApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://gkehub.googleapis.com";

const RETRYABLE = [429, 500, 502, 503, 504];

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function pause(attempt: number, retryAfter: string | null): Promise<void> {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  const ms = Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds * 1000, 2000) : 50 * 2 ** attempt;
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function appendQuery(url: URL, query?: QueryParams): void {
  for (const [key, raw] of Object.entries(query ?? {})) {
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      if (value !== undefined && value !== null) url.searchParams.append(key, String(value));
    }
  }
}

// ---------------------------------------------------------------------------
// Resource types
// ---------------------------------------------------------------------------

export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  error?: GoogleRpcStatus;
  metadata?: JsonObject;
  response?: JsonObject;
}

export interface GoogleRpcStatus extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

export type Empty = JsonObject;
export type CancelOperationRequest = JsonObject;

export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

export interface Expr extends JsonObject {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

export interface Binding extends JsonObject {
  role?: string;
  members?: string[];
  condition?: Expr;
}

export interface AuditLogConfig extends JsonObject {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

export interface AuditConfig extends JsonObject {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

export interface Policy extends JsonObject {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

export interface LifecycleState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "CREATING" | "READY" | "DELETING" | "UPDATING";
}

export interface Role extends JsonObject {
  predefinedRole?: "UNKNOWN" | "ADMIN" | "EDIT" | "VIEW" | "ANTHOS_SUPPORT";
}

export interface RBACRoleBinding extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  state?: LifecycleState;
  role?: Role;
  user?: string;
  group?: string;
}

export interface Namespace extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  namespaceLabels?: Record<string, string>;
  scope?: string;
  state?: LifecycleState;
}

export interface Scope extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  namespaceLabels?: Record<string, string>;
  state?: LifecycleState;
}

export interface MembershipBinding extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  scope?: string;
  state?: LifecycleState;
}

export interface Membership extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
  description?: string;
  endpoint?: JsonObject;
  authority?: JsonObject;
  monitoringConfig?: JsonObject;
  uniqueId?: string;
  externalId?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  state?: JsonObject;
}

export interface Feature extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
  spec?: JsonObject;
  state?: JsonObject;
  membershipSpecs?: Record<string, JsonObject>;
  membershipStates?: Record<string, JsonObject>;
  scopeSpecs?: Record<string, JsonObject>;
  scopeStates?: Record<string, JsonObject>;
  fleetDefaultMemberConfig?: JsonObject;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  resourceState?: JsonObject;
}

export interface Fleet extends JsonObject {
  name?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  uid?: string;
  state?: LifecycleState;
  defaultClusterConfig?: JsonObject;
}

export interface ListMembershipsResponse extends JsonObject {
  resources?: Membership[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListAdminClusterMembershipsResponse extends JsonObject {
  adminClusterMemberships?: Membership[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListBoundMembershipsResponse extends JsonObject {
  memberships?: Membership[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListFeaturesResponse extends JsonObject {
  resources?: Feature[];
  nextPageToken?: string;
}

export interface ListFleetsResponse extends JsonObject {
  fleets?: Fleet[];
  nextPageToken?: string;
}

export interface ListMembershipBindingsResponse extends JsonObject {
  membershipBindings?: MembershipBinding[];
  nextPageToken?: string;
}

export interface ListScopeNamespacesResponse extends JsonObject {
  scopeNamespaces?: Namespace[];
  nextPageToken?: string;
}

export interface ListScopeRBACRoleBindingsResponse extends JsonObject {
  rbacrolebindings?: RBACRoleBinding[];
  nextPageToken?: string;
}

export interface ListScopesResponse extends JsonObject {
  scopes?: Scope[];
  nextPageToken?: string;
}

export interface ListPermittedScopesResponse extends JsonObject {
  scopes?: Scope[];
  nextPageToken?: string;
}

export interface GenerateMembershipRBACRoleBindingYAMLResponse extends JsonObject {
  roleBindingsYaml?: string;
}

export interface ConnectAgentResource extends JsonObject {
  type?: JsonObject;
  manifest?: string;
}

export interface GenerateConnectManifestResponse extends JsonObject {
  manifest?: ConnectAgentResource[];
}

export interface ValidationResult extends JsonObject {
  validator?: "VALIDATOR_TYPE_UNSPECIFIED" | "MEMBERSHIP_ID" | "CROSS_PROJECT_PERMISSION";
  success?: boolean;
  result?: string;
}

export interface ValidateCreateMembershipRequest extends JsonObject {
  membership?: Membership;
  membershipId?: string;
}

export interface ValidateCreateMembershipResponse extends JsonObject {
  validationResults?: ValidationResult[];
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
  getRbacrolebinding(p: { name: string }, o?: RequestOptions): Promise<RBACRoleBinding>;
  deleteRbacrolebinding(p: { name: string }, o?: RequestOptions): Promise<Operation>;
  patchRbacrolebinding(p: { name: string }, body: RBACRoleBinding, o?: RequestOptions): Promise<Operation>;
  listLocations(p: { name: string }, o?: RequestOptions): Promise<ListLocationsResponse>;
  listOperations(p: { name: string }, o?: RequestOptions): Promise<ListOperationsResponse>;
  cancelOperation(p: { name: string }, body: CancelOperationRequest, o?: RequestOptions): Promise<Empty>;
  generateConnectManifest(p: { name: string }, o?: RequestOptions): Promise<GenerateConnectManifestResponse>;
  listBindings(p: { parent: string }, o?: RequestOptions): Promise<ListMembershipBindingsResponse>;
  createBinding(p: { parent: string }, body: MembershipBinding, o?: RequestOptions): Promise<Operation>;
  listFeatures(p: { parent: string }, o?: RequestOptions): Promise<ListFeaturesResponse>;
  createFeature(p: { parent: string }, body: Feature, o?: RequestOptions): Promise<Operation>;
  listFleets(p: { parent: string }, o?: RequestOptions): Promise<ListFleetsResponse>;
  createFleet(p: { parent: string }, body: Fleet, o?: RequestOptions): Promise<Operation>;
  listMemberships(p: { parent: string }, o?: RequestOptions): Promise<ListMembershipsResponse>;
  createMembership(p: { parent: string }, body: Membership, o?: RequestOptions): Promise<Operation>;
  listAdminMemberships(p: { parent: string }, o?: RequestOptions): Promise<ListAdminClusterMembershipsResponse>;
  validateCreateMembership(
    p: { parent: string },
    body: ValidateCreateMembershipRequest,
    o?: RequestOptions
  ): Promise<ValidateCreateMembershipResponse>;
  listNamespaces(p: { parent: string }, o?: RequestOptions): Promise<ListScopeNamespacesResponse>;
  createNamespace(p: { parent: string }, body: Namespace, o?: RequestOptions): Promise<Operation>;
  listRbacrolebindings(p: { parent: string }, o?: RequestOptions): Promise<ListScopeRBACRoleBindingsResponse>;
  createRbacrolebinding(p: { parent: string }, body: RBACRoleBinding, o?: RequestOptions): Promise<Operation>;
  generateMembershipRbacRoleBindingYaml(
    p: { parent: string },
    body: RBACRoleBinding,
    o?: RequestOptions
  ): Promise<GenerateMembershipRBACRoleBindingYAMLResponse>;
  listScopes(p: { parent: string }, o?: RequestOptions): Promise<ListScopesResponse>;
  createScope(p: { parent: string }, body: Scope, o?: RequestOptions): Promise<Operation>;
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

/**
 * Thin client for the GKE Hub API v1alpha. Transport concerns (timeouts,
 * abort signals, retry with exponential backoff honouring `Retry-After`) live
 * in {@link GkeHubClient.request}; the per-operation methods are bound from
 * {@link ROUTES}.
 */
export class GkeHubClient {
  private readonly base: string;
  private readonly headers: Record<string, string>;
  private readonly doFetch: typeof globalThis.fetch;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GkeHubClientConfig = {}) {
    this.base = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.headers = { Accept: "application/json", ...config.headers };
    this.doFetch = config.fetch ?? globalThis.fetch;
    this.timeout = config.timeoutMs ?? 30000;
    this.retries = config.maxRetries ?? 2;
    this.signal = config.signal;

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
  async request<T>(method: string, path: string, body?: JsonObject, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, options?.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(Object.entries({ ...this.headers, ...options?.headers }));
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        const response = await this.doFetch(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) return parsed as T;
        if (RETRYABLE.includes(response.status) && attempt < this.retries) {
          await pause(attempt, response.headers.get("Retry-After"));
          continue;
        }
        throw new GkeHubApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof GkeHubApiError || attempt >= this.retries) throw error;
        await pause(attempt, null);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

export interface GkeHubClient extends GkeHubApi {}

/** Creates a client with the given configuration. */
export function createClient(config: GkeHubClientConfig = {}): GkeHubClient {
  return new GkeHubClient(config);
}
