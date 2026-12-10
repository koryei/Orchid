/**
 * Zero-dependency TypeScript SDK for the vRealize Network Insight API (1.0.0).
 *
 * Pure Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-vmware.local-vrni-1.0.0-openapi.json`.
 */
import { OPERATIONS, type OperationSpec, type ParamSpec } from "./operations";
import type {
  ApiError,
  Application,
  ApplicationRequest,
  DataSourceListResponse,
  EntityDetail,
  EntityName,
  NamesRequest,
  NamesResponse,
  Node,
  NodeListResult,
  NSXControllerDataCollection,
  PagedListResponseWithTime,
  RecommendedRules,
  RecommendedRulesRequest,
  SearchRequest,
  SNMPConfig,
  Tier,
  TierListResponse,
  TierRequest,
  Token,
  UserCredential,
  VersionResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link VrniClient}. */
export interface VrniClientOptions {
  /** API root, defaults to `https://vrni.example.com/api/ni`. */
  baseUrl?: string;
  /** Static `NetworkInsight` token. Prefer {@link VrniClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async token supplier, invoked before every request. */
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
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Values supplied to an operation invocation. */
export interface InvokeOptions extends RequestOptions {}

/** Error thrown for any non-2xx response or transport failure. */
export class VrniApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VrniApiError";
    this.status = status;
    this.body = body;
  }

  /** The parsed API error payload, when the server returned one. */
  get apiError(): ApiError | undefined {
    return typeof this.body === "object" && this.body !== null ? (this.body as ApiError) : undefined;
  }
}

const DEFAULT_BASE_URL = "https://vrni.example.com/api/ni";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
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
  if (err instanceof VrniApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitParams(params: readonly ParamSpec[], values: InvokeOptions): {
  pathParams: Record<string, string | number | boolean>;
  query: Record<string, string | number | boolean | undefined>;
  headers: Record<string, string>;
} {
  const pathParams: Record<string, string | number | boolean> = {};
  const query: Record<string, string | number | boolean | undefined> = {};
  const headers: Record<string, string> = {};
  for (const param of params) {
    const raw = values.pathParams?.[param.name] ?? values.query?.[param.name];
    if (raw === undefined) {
      if (param.required) {
        throw new Error(`Missing required ${param.kind} parameter: ${param.name}`);
      }
      continue;
    }
    if (param.kind === "path") {
      pathParams[param.name] = raw;
    } else if (param.kind === "query") {
      query[param.name] = raw;
    } else {
      headers[param.name] = String(raw);
    }
  }
  return { pathParams, query, headers };
}

/** Typed client for the vRealize Network Insight API. */
export class VrniClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: VrniClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof VrniApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`NetworkInsight ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new VrniApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Invokes any operation of the API by its `operationId`.
   *
   * Path parameters go in `pathParams`, query parameters in `query`, and the
   * JSON request body in `body`.
   */
  async invoke<T = unknown>(operationId: string, options: InvokeOptions = {}): Promise<T> {
    const op = OPERATIONS.find((candidate) => candidate.operationId === operationId);
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.call<T>(op, options);
  }

  /** Invokes a resolved {@link OperationSpec}. */
  async call<T>(op: OperationSpec, options: InvokeOptions = {}): Promise<T> {
    const { pathParams, query, headers } = splitParams(op.params, options);
    return this.request<T>(op.method, op.path, {
      pathParams,
      query,
      headers,
      body: op.hasBody ? (options.body ?? {}) : undefined,
    });
  }

  // ---- Authentication -----------------------------------------------------

  /** `DELETE /auth/token` - Delete an auth token. */
  deleteAuthToken(): Promise<void> {
    return this.request<void>("DELETE", "/auth/token");
  }

  /** `POST /auth/token` - Create an auth token. */
  createAuthToken(body: UserCredential): Promise<Token> {
    return this.request<Token>("POST", "/auth/token", { body });
  }

  // ---- Data sources -------------------------------------------------------

  /** `GET /data-sources/{kind}` - Lists data sources of a kind. */
  listDataSources(kind: string): Promise<DataSourceListResponse> {
    return this.request<DataSourceListResponse>("GET", `/data-sources/${encodePathValue(kind)}`);
  }

  /** `POST /data-sources/{kind}` - Adds a data source of a kind. */
  addDataSource(kind: string, body: EntityDetail): Promise<EntityDetail> {
    return this.request<EntityDetail>("POST", `/data-sources/${encodePathValue(kind)}`, { body });
  }

  /** `GET /data-sources/{kind}/{id}` - Shows a data source. */
  getDataSource(kind: string, id: string): Promise<EntityDetail> {
    return this.request<EntityDetail>("GET", "/data-sources/{kind}/{id}", { pathParams: { kind, id } });
  }

  /** `PUT /data-sources/{kind}/{id}` - Updates a data source. */
  updateDataSource(kind: string, id: string, body: EntityDetail): Promise<EntityDetail> {
    return this.request<EntityDetail>("PUT", "/data-sources/{kind}/{id}", { pathParams: { kind, id }, body });
  }

  /** `DELETE /data-sources/{kind}/{id}` - Deletes a data source. */
  deleteDataSource(kind: string, id: string): Promise<void> {
    return this.request<void>("DELETE", "/data-sources/{kind}/{id}", { pathParams: { kind, id } });
  }

  /** `POST /data-sources/{kind}/{id}/{action}` - Enables or disables a data source. */
  toggleDataSource(kind: string, id: string, action: "enable" | "disable"): Promise<void> {
    return this.request<void>("POST", "/data-sources/{kind}/{id}/{action}", { pathParams: { kind, id, action } });
  }

  /** `GET /data-sources/{kind}/{id}/snmp-config` - Shows the SNMP configuration. */
  getSnmpConfig(kind: string, id: string): Promise<SNMPConfig> {
    return this.request<SNMPConfig>("GET", "/data-sources/{kind}/{id}/snmp-config", { pathParams: { kind, id } });
  }

  /** `PUT /data-sources/{kind}/{id}/snmp-config` - Updates the SNMP configuration. */
  updateSnmpConfig(kind: string, id: string, body: SNMPConfig): Promise<SNMPConfig> {
    return this.request<SNMPConfig>("PUT", "/data-sources/{kind}/{id}/snmp-config", {
      pathParams: { kind, id },
      body,
    });
  }

  // ---- Infrastructure -----------------------------------------------------

  /** `GET /infra/nodes` - Lists infrastructure nodes. */
  listNodes(): Promise<NodeListResult> {
    return this.request<NodeListResult>("GET", "/infra/nodes");
  }

  /** `GET /infra/nodes/{id}` - Shows a node. */
  getNode(id: string): Promise<Node> {
    return this.request<Node>("GET", "/infra/nodes/{id}", { pathParams: { id } });
  }

  /** `GET /info/version` - Shows the API version. */
  getVersion(): Promise<VersionResponse> {
    return this.request<VersionResponse>("GET", "/info/version");
  }

  // ---- Search & entities --------------------------------------------------

  /** `POST /search` - Searches entities with a filter expression. */
  searchEntities(body: SearchRequest): Promise<PagedListResponseWithTime> {
    return this.request<PagedListResponseWithTime>("POST", "/search", { body });
  }

  /** `POST /entities/names` - Resolves names for up to 1000 entities. */
  getNames(body: NamesRequest): Promise<NamesResponse> {
    return this.request<NamesResponse>("POST", "/entities/names", { body });
  }

  /** `GET /entities/names/{id}` - Resolves the name of a single entity. */
  getName(id: string, time?: number): Promise<EntityName> {
    return this.request<EntityName>("GET", "/entities/names/{id}", { pathParams: { id }, query: { time } });
  }

  /** `GET /entities/{kind}` - Lists entities of a kind with cursor paging. */
  listEntities(kind: string, query: RequestOptions["query"] = {}): Promise<PagedListResponseWithTime> {
    return this.request<PagedListResponseWithTime>("GET", "/entities/{kind}", { pathParams: { kind }, query });
  }

  /** `GET /entities/{kind}/{id}` - Shows a single entity. */
  getEntity(kind: string, id: string, time?: number): Promise<EntityDetail> {
    return this.request<EntityDetail>("GET", "/entities/{kind}/{id}", {
      pathParams: { kind, id },
      query: { time },
    });
  }

  // ---- Applications -------------------------------------------------------

  /** `GET /groups/applications` - Lists applications. */
  listApplications(query: RequestOptions["query"] = {}): Promise<PagedListResponseWithTime> {
    return this.request<PagedListResponseWithTime>("GET", "/groups/applications", { query });
  }

  /** `POST /groups/applications` - Creates an application. */
  addApplication(body: ApplicationRequest): Promise<Application> {
    return this.request<Application>("POST", "/groups/applications", { body });
  }

  /** `GET /groups/applications/{id}` - Shows an application. */
  getApplication(id: string): Promise<Application> {
    return this.request<Application>("GET", "/groups/applications/{id}", { pathParams: { id } });
  }

  /** `DELETE /groups/applications/{id}` - Deletes an application. */
  deleteApplication(id: string): Promise<void> {
    return this.request<void>("DELETE", "/groups/applications/{id}", { pathParams: { id } });
  }

  /** `GET /groups/applications/{id}/tiers` - Lists tiers of an application. */
  listApplicationTiers(id: string): Promise<TierListResponse> {
    return this.request<TierListResponse>("GET", "/groups/applications/{id}/tiers", { pathParams: { id } });
  }

  /** `POST /groups/applications/{id}/tiers` - Creates a tier. */
  addTier(id: string, body: TierRequest): Promise<Tier> {
    return this.request<Tier>("POST", "/groups/applications/{id}/tiers", { pathParams: { id }, body });
  }

  /** `GET /groups/applications/{id}/tiers/{tier-id}` - Shows a tier of an application. */
  getApplicationTier(id: string, tierId: string): Promise<Tier> {
    return this.request<Tier>("GET", "/groups/applications/{id}/tiers/{tier-id}", {
      pathParams: { id, "tier-id": tierId },
    });
  }

  /** `DELETE /groups/applications/{id}/tiers/{tier-id}` - Deletes a tier. */
  deleteTier(id: string, tierId: string): Promise<void> {
    return this.request<void>("DELETE", "/groups/applications/{id}/tiers/{tier-id}", {
      pathParams: { id, "tier-id": tierId },
    });
  }

  /** `GET /groups/tiers/{tier-id}` - Shows a tier by id. */
  getTier(tierId: string): Promise<Tier> {
    return this.request<Tier>("GET", "/groups/tiers/{tier-id}", { pathParams: { "tier-id": tierId } });
  }

  // ---- Microsegmentation --------------------------------------------------

  /** `POST /micro-seg/recommended-rules` - Recommends logical firewall rules. */
  listRecommendedRules(body: RecommendedRulesRequest): Promise<RecommendedRules> {
    return this.request<RecommendedRules>("POST", "/micro-seg/recommended-rules", { body });
  }

  /** `POST /micro-seg/recommended-rules/nsx` - Exports recommended rules for NSX-V. */
  exportNsxRecommendedRules(body: RecommendedRulesRequest): Promise<string> {
    return this.request<string>("POST", "/micro-seg/recommended-rules/nsx", { body });
  }

  /** `GET /data-sources/nsxv-managers/{id}/controller-cluster` - Shows NSX controller-cluster details. */
  getNsxvControllerCluster(id: string): Promise<NSXControllerDataCollection> {
    return this.request<NSXControllerDataCollection>("GET", "/data-sources/nsxv-managers/{id}/controller-cluster", {
      pathParams: { id },
    });
  }

  /** `PUT /data-sources/nsxv-managers/{id}/controller-cluster` - Updates NSX controller-cluster details. */
  updateNsxvControllerCluster(id: string, body: NSXControllerDataCollection): Promise<NSXControllerDataCollection> {
    return this.request<NSXControllerDataCollection>("PUT", "/data-sources/nsxv-managers/{id}/controller-cluster", {
      pathParams: { id },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));
