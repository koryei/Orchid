/**
 * Zero-dependency TypeScript SDK for IX-API 2.1.0 (Internet Exchange API).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Covers 100% of the operations defined in the OpenAPI document.
 *
 * All hostile input (path parameters, query values, JSON bodies, headers and
 * the base URL) passes through the guards exported by `./security`.
 */
import {
  RefreshMutex,
  expandPath,
  resolveUrl,
  safeMessage,
  sanitizeBaseUrl,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
  scrubSecrets,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the IX-API OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/accounts", operationId: "accounts_list" },
  { method: "POST", path: "/accounts", operationId: "accounts_create" },
  { method: "DELETE", path: "/accounts/{id}", operationId: "accounts_destroy" },
  { method: "GET", path: "/accounts/{id}", operationId: "accounts_read" },
  { method: "PATCH", path: "/accounts/{id}", operationId: "accounts_partial_update" },
  { method: "PUT", path: "/accounts/{id}", operationId: "accounts_update" },
  { method: "POST", path: "/auth/refresh", operationId: "auth_token_refresh" },
  { method: "POST", path: "/auth/token", operationId: "auth_token_create" },
  { method: "GET", path: "/connections", operationId: "connections_list" },
  { method: "GET", path: "/connections/{id}", operationId: "connections_read" },
  { method: "GET", path: "/contacts", operationId: "contacts_list" },
  { method: "POST", path: "/contacts", operationId: "contacts_create" },
  { method: "DELETE", path: "/contacts/{id}", operationId: "contacts_destroy" },
  { method: "GET", path: "/contacts/{id}", operationId: "contacts_read" },
  { method: "PATCH", path: "/contacts/{id}", operationId: "contacts_partial_update" },
  { method: "PUT", path: "/contacts/{id}", operationId: "contacts_update" },
  { method: "GET", path: "/devices", operationId: "devices_list" },
  { method: "GET", path: "/devices/{id}", operationId: "devices_read" },
  { method: "GET", path: "/facilities", operationId: "facilities_list" },
  { method: "GET", path: "/facilities/{id}", operationId: "facilities_read" },
  { method: "GET", path: "/health", operationId: "api_health_read" },
  { method: "GET", path: "/implementation", operationId: "api_implementation_read" },
  { method: "GET", path: "/ips", operationId: "ips_list" },
  { method: "POST", path: "/ips", operationId: "ips_create" },
  { method: "GET", path: "/ips/{id}", operationId: "ips_read" },
  { method: "PATCH", path: "/ips/{id}", operationId: "ips_partial_update" },
  { method: "PUT", path: "/ips/{id}", operationId: "ips_update" },
  { method: "GET", path: "/macs", operationId: "macs_list" },
  { method: "POST", path: "/macs", operationId: "macs_create" },
  { method: "DELETE", path: "/macs/{id}", operationId: "macs_destroy" },
  { method: "GET", path: "/macs/{id}", operationId: "macs_read" },
  { method: "GET", path: "/member-joining-rules", operationId: "member_joining_rules_list" },
  { method: "POST", path: "/member-joining-rules", operationId: "member_joining_rules_create" },
  { method: "DELETE", path: "/member-joining-rules/{id}", operationId: "member_joining_rules_destroy" },
  { method: "GET", path: "/member-joining-rules/{id}", operationId: "member_joining_rules_read" },
  { method: "PATCH", path: "/member-joining-rules/{id}", operationId: "member_joining_rules_partial_update" },
  { method: "PUT", path: "/member-joining-rules/{id}", operationId: "member_joining_rules_update" },
  { method: "GET", path: "/metro-area-networks", operationId: "metro_area_networks_list" },
  { method: "GET", path: "/metro-area-networks/{id}", operationId: "metro_area_networks_read" },
  { method: "GET", path: "/metro-areas", operationId: "metro_areas_list" },
  { method: "GET", path: "/metro-areas/{id}", operationId: "metro_areas_read" },
  { method: "GET", path: "/network-feature-configs", operationId: "network_feature_configs_list" },
  { method: "POST", path: "/network-feature-configs", operationId: "network_feature_configs_create" },
  { method: "DELETE", path: "/network-feature-configs/{id}", operationId: "network_feature_configs_destroy" },
  { method: "GET", path: "/network-feature-configs/{id}", operationId: "network_feature_configs_read" },
  { method: "PATCH", path: "/network-feature-configs/{id}", operationId: "network_feature_configs_partial_update" },
  { method: "PUT", path: "/network-feature-configs/{id}", operationId: "network_feature_configs_update" },
  { method: "GET", path: "/network-features", operationId: "network_features_list" },
  { method: "GET", path: "/network-features/{id}", operationId: "network_features_read" },
  { method: "GET", path: "/network-service-configs", operationId: "network_service_configs_list" },
  { method: "POST", path: "/network-service-configs", operationId: "network_service_configs_create" },
  { method: "DELETE", path: "/network-service-configs/{id}", operationId: "network_service_configs_destroy" },
  { method: "GET", path: "/network-service-configs/{id}", operationId: "network_service_configs_read" },
  { method: "PATCH", path: "/network-service-configs/{id}", operationId: "network_service_configs_partial_update" },
  { method: "PUT", path: "/network-service-configs/{id}", operationId: "network_service_configs_update" },
  {
    method: "GET",
    path: "/network-service-configs/{id}/cancellation-policy",
    operationId: "network_service_config_cancellation_policy_read",
  },
  { method: "GET", path: "/network-services", operationId: "network_services_list" },
  { method: "POST", path: "/network-services", operationId: "network_services_create" },
  { method: "DELETE", path: "/network-services/{id}", operationId: "network_services_destroy" },
  { method: "GET", path: "/network-services/{id}", operationId: "network_services_read" },
  { method: "PATCH", path: "/network-services/{id}", operationId: "network_services_partial_update" },
  { method: "PUT", path: "/network-services/{id}", operationId: "network_services_update" },
  {
    method: "GET",
    path: "/network-services/{id}/cancellation-policy",
    operationId: "network_service_cancellation_policy_read",
  },
  {
    method: "DELETE",
    path: "/network-services/{id}/change-request",
    operationId: "network_service_change_request_destroy",
  },
  {
    method: "GET",
    path: "/network-services/{id}/change-request",
    operationId: "network_service_change_request_read",
  },
  {
    method: "POST",
    path: "/network-services/{id}/change-request",
    operationId: "network-service-change-request_create",
  },
  { method: "GET", path: "/pops", operationId: "pops_list" },
  { method: "GET", path: "/pops/{id}", operationId: "pops_read" },
  { method: "GET", path: "/ports", operationId: "ports_list" },
  { method: "GET", path: "/ports/{id}", operationId: "ports_read" },
  { method: "GET", path: "/product-offerings", operationId: "product_offerings_list" },
  { method: "GET", path: "/product-offerings/{id}", operationId: "product_offerings_read" },
  { method: "GET", path: "/role-assignments", operationId: "role_assignments_list" },
  { method: "POST", path: "/role-assignments", operationId: "role_assignments_create" },
  { method: "DELETE", path: "/role-assignments/{assignment_id}", operationId: "role_assignments_destroy" },
  { method: "GET", path: "/role-assignments/{assignment_id}", operationId: "role_assignments_read" },
  { method: "GET", path: "/roles", operationId: "roles_list" },
  { method: "GET", path: "/roles/{id}", operationId: "roles_read" },
];

/** Any JSON value returned by IX-API. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter (arrays are comma-joined). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Query-string bag, e.g. `{ state: "production", id: ["a", "b"] }`. */
export type QueryParams = Record<string, QueryValue>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Parameters accepted by {@link IxApiClient.requestOperation}. */
export interface OperationParams {
  readonly path?: Record<string, PathValue>;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link IxApiClient}. */
export interface ClientOptions {
  /** API root, defaults to the IX-API server URL. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff wait in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** An IX-API authentication token pair. */
export interface AuthToken {
  readonly access_token: string;
  readonly refresh_token: string;
}

/** Cancellation policy of a service or config. */
export interface CancellationPolicy {
  readonly decommission_at: string;
  readonly charged_until: string;
}

/** RFC 7807 problem document returned on errors. */
export interface ProblemResponse {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(scrubSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request exceeds its per-attempt timeout. */
export class TimeoutError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "TimeoutError";
  }
}

const DEFAULT_BASE_URL = "https://api.ix-api.net/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RETRYABLE_CODES = new Set<string>([
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ENOTFOUND",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
  "ConnectionClosed",
]);

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return null;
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

/** Abortable backoff: an aborted wait rejects immediately with `AbortError`. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("The operation was aborted.", "AbortError"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new DOMException("The operation was aborted.", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function errorCode(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return "";
  }
  const record = error as Record<string, unknown>;
  const cause = record["cause"];
  const candidates = [record["code"], record["name"]];
  if (typeof cause === "object" && cause !== null) {
    const nested = cause as Record<string, unknown>;
    candidates.push(nested["code"], nested["name"]);
  }
  for (const candidate of candidates) {
    if (typeof candidate === "string" && RETRYABLE_CODES.has(candidate)) {
      return candidate;
    }
  }
  return "";
}

/** Network faults (reset, refused, closed socket) are safe to retry. */
function isTransientError(error: unknown): boolean {
  if (errorCode(error).length > 0) {
    return true;
  }
  if (error instanceof TypeError) {
    return true;
  }
  const message = error instanceof Error ? error.message : "";
  return /fetch failed|socket|network|terminated|connection/i.test(message);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/** Parse `Retry-After` as delta-seconds or as an HTTP-date. */
function parseRetryAfter(raw: string | null): number {
  if (raw === null) {
    return 0;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(trimmed);
  if (Number.isFinite(date)) {
    return Math.max(0, date - Date.now());
  }
  return 0;
}

/**
 * Typed client for IX-API.
 *
 * @example
 * const client = new IxApiClient({ accessToken: "..." });
 * const accounts = await client.accountsList({ state: "production" });
 */
export class IxApiClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshMutex = new RefreshMutex();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = sanitizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.accessToken = options.accessToken;
    this.headers = Object.freeze({ ...(options.headers ?? {}) });
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Set (or clear) the bearer token used for subsequent requests. */
  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: QueryParams): URL {
    const expanded = expandPath(path, pathParams);
    return resolveUrl(this.baseUrl, expanded, query);
  }

  /** Dispatch any operation by its OpenAPI `operationId`. */
  async requestOperation<T = Json>(operationId: string, params: OperationParams = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error("Unknown operationId");
    }
    return this.request<T>(
      endpoint.method,
      endpoint.path,
      params.path ?? {},
      params.body,
      params.query,
      { signal: params.signal }
    );
  }

  /**
   * Refresh the bearer token exactly once for concurrent callers.
   *
   * The single-flight guard prevents a refresh stampede: N parallel callers
   * share one `/auth/refresh` request and one token rotation.
   */
  async refreshAccessToken(refreshToken: string, signal?: AbortSignal): Promise<AuthToken> {
    return this.refreshMutex.run(async () => {
      const token = await this.request<AuthToken>(
        "POST",
        "/auth/refresh",
        {},
        { refresh_token: refreshToken },
        undefined,
        { signal }
      );
      this.setAccessToken(token.access_token);
      return token;
    });
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    query: QueryParams | undefined,
    options: { signal?: AbortSignal }
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const hasBody = body !== undefined;
    const payload = hasBody ? sanitizePayload(body) : undefined;

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (options.signal?.aborted) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set(
            "Content-Type",
            method === "PATCH" ? "application/merge-patch+json" : "application/json"
          );
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(payload) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return (parsed ?? null) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAbortError(error) && !timedOut) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        if (canRetry && (timedOut || isTransientError(error))) {
          await sleep(this.backoffDelay(attempt), options.signal);
          continue;
        }
        if (timedOut) {
          throw new TimeoutError(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`, {
            cause: error,
          });
        }
        if (isAbortError(error)) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        if (isTerminalError(error)) {
          throw error;
        }
        throw new Error(safeMessage(error, `Request failed: ${method} ${path}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter > 0) {
      return Math.min(retryAfter, this.maxRetryDelayMs);
    }
    return this.backoffDelay(attempt);
  }

  private backoffDelay(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryDelayMs);
  }

  accountsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("accounts_list", { query, signal });
  }

  accountsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("accounts_create", { body, signal });
  }

  accountsDestroy(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("accounts_destroy", { path: { id }, signal });
  }

  accountsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("accounts_read", { path: { id }, signal });
  }

  accountsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("accounts_partial_update", { path: { id }, body, signal });
  }

  accountsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("accounts_update", { path: { id }, body, signal });
  }

  authTokenRefresh(body: unknown, signal?: AbortSignal): Promise<AuthToken> {
    return this.requestOperation<AuthToken>("auth_token_refresh", { body, signal });
  }

  authTokenCreate(body: unknown, signal?: AbortSignal): Promise<AuthToken> {
    return this.requestOperation<AuthToken>("auth_token_create", { body, signal });
  }

  connectionsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("connections_list", { query, signal });
  }

  connectionsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("connections_read", { path: { id }, signal });
  }

  contactsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("contacts_list", { query, signal });
  }

  contactsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("contacts_create", { body, signal });
  }

  contactsDestroy(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("contacts_destroy", { path: { id }, signal });
  }

  contactsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("contacts_read", { path: { id }, signal });
  }

  contactsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("contacts_partial_update", { path: { id }, body, signal });
  }

  contactsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("contacts_update", { path: { id }, body, signal });
  }

  devicesList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("devices_list", { query, signal });
  }

  devicesRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("devices_read", { path: { id }, signal });
  }

  facilitiesList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("facilities_list", { query, signal });
  }

  facilitiesRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("facilities_read", { path: { id }, signal });
  }

  apiHealthRead(signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("api_health_read", { signal });
  }

  apiImplementationRead(signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("api_implementation_read", { signal });
  }

  ipsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ips_list", { query, signal });
  }

  ipsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ips_create", { body, signal });
  }

  ipsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ips_read", { path: { id }, signal });
  }

  ipsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ips_partial_update", { path: { id }, body, signal });
  }

  ipsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ips_update", { path: { id }, body, signal });
  }

  macsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("macs_list", { query, signal });
  }

  macsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("macs_create", { body, signal });
  }

  macsDestroy(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("macs_destroy", { path: { id }, signal });
  }

  macsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("macs_read", { path: { id }, signal });
  }

  memberJoiningRulesList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("member_joining_rules_list", { query, signal });
  }

  memberJoiningRulesCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("member_joining_rules_create", { body, signal });
  }

  memberJoiningRulesDestroy(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("member_joining_rules_destroy", { path: { id }, signal });
  }

  memberJoiningRulesRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("member_joining_rules_read", { path: { id }, signal });
  }

  memberJoiningRulesPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("member_joining_rules_partial_update", { path: { id }, body, signal });
  }

  memberJoiningRulesUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("member_joining_rules_update", { path: { id }, body, signal });
  }

  metroAreaNetworksList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("metro_area_networks_list", { query, signal });
  }

  metroAreaNetworksRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("metro_area_networks_read", { path: { id }, signal });
  }

  metroAreasList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("metro_areas_list", { query, signal });
  }

  metroAreasRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("metro_areas_read", { path: { id }, signal });
  }

  networkFeatureConfigsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_feature_configs_list", { query, signal });
  }

  networkFeatureConfigsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_feature_configs_create", { body, signal });
  }

  networkFeatureConfigsDestroy(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_feature_configs_destroy", { path: { id }, signal });
  }

  networkFeatureConfigsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_feature_configs_read", { path: { id }, signal });
  }

  networkFeatureConfigsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_feature_configs_partial_update", { path: { id }, body, signal });
  }

  networkFeatureConfigsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_feature_configs_update", { path: { id }, body, signal });
  }

  networkFeaturesList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_features_list", { query, signal });
  }

  networkFeaturesRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_features_read", { path: { id }, signal });
  }

  networkServiceConfigsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_configs_list", { query, signal });
  }

  networkServiceConfigsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_configs_create", { body, signal });
  }

  networkServiceConfigsDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_configs_destroy", { path: { id }, body, signal });
  }

  networkServiceConfigsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_configs_read", { path: { id }, signal });
  }

  networkServiceConfigsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_configs_partial_update", { path: { id }, body, signal });
  }

  networkServiceConfigsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_configs_update", { path: { id }, body, signal });
  }

  networkServiceConfigCancellationPolicyRead(
    id: PathValue,
    query?: QueryParams,
    signal?: AbortSignal
  ): Promise<CancellationPolicy> {
    return this.requestOperation<CancellationPolicy>("network_service_config_cancellation_policy_read", {
      path: { id },
      query,
      signal,
    });
  }

  networkServicesList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_services_list", { query, signal });
  }

  networkServicesCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_services_create", { body, signal });
  }

  networkServicesDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_services_destroy", { path: { id }, body, signal });
  }

  networkServicesRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_services_read", { path: { id }, signal });
  }

  networkServicesPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_services_partial_update", { path: { id }, body, signal });
  }

  networkServicesUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_services_update", { path: { id }, body, signal });
  }

  networkServiceCancellationPolicyRead(
    id: PathValue,
    query?: QueryParams,
    signal?: AbortSignal
  ): Promise<CancellationPolicy> {
    return this.requestOperation<CancellationPolicy>("network_service_cancellation_policy_read", {
      path: { id },
      query,
      signal,
    });
  }

  networkServiceChangeRequestDestroy(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_change_request_destroy", { path: { id }, signal });
  }

  networkServiceChangeRequestRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network_service_change_request_read", { path: { id }, signal });
  }

  networkServiceChangeRequestCreate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("network-service-change-request_create", { path: { id }, body, signal });
  }

  popsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("pops_list", { query, signal });
  }

  popsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("pops_read", { path: { id }, signal });
  }

  portsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ports_list", { query, signal });
  }

  portsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("ports_read", { path: { id }, signal });
  }

  productOfferingsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("product_offerings_list", { query, signal });
  }

  productOfferingsRead(id: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("product_offerings_read", { path: { id }, signal });
  }

  roleAssignmentsList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("role_assignments_list", { query, signal });
  }

  roleAssignmentsCreate(body: unknown, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("role_assignments_create", { body, signal });
  }

  roleAssignmentsDestroy(assignmentId: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("role_assignments_destroy", { path: { assignment_id: assignmentId }, signal });
  }

  roleAssignmentsRead(assignmentId: PathValue, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("role_assignments_read", { path: { assignment_id: assignmentId }, signal });
  }

  rolesList(query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("roles_list", { query, signal });
  }

  rolesRead(id: PathValue, query?: QueryParams, signal?: AbortSignal): Promise<Json> {
    return this.requestOperation("roles_read", { path: { id }, query, signal });
  }
}

/** Guard errors must never be retried: they are deterministic input rejections. */
function isTerminalError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  if (isAbortError(error)) {
    return false;
  }
  return /Unsafe path parameter|Empty path parameter|Path parameter too long|Missing required path parameter|Invalid endpoint path|Unsupported protocol|URL origin mismatch|Invalid CRLF sequence|Invalid header name|Reserved header|Invalid base URL|Credentials are not allowed|Prototype pollution|Payload |Unsupported payload type|Invalid control character|Unknown operationId/i.test(
    error.message
  );
}

/** Convenience factory mirroring `new IxApiClient(options)`. */
export function createClient(options: ClientOptions = {}): IxApiClient {
  return new IxApiClient(options);
}
