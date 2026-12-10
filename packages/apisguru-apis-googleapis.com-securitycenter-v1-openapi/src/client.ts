/**
 * Zero-dependency TypeScript SDK for the Google Security Command Center API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-securitycenter-v1-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Arbitrary JSON payload returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload accepted by or returned from the API. */
export type JsonObject = { [key: string]: JsonValue };

/** Scalar value accepted as a query parameter. */
export type QueryValue = string | number | boolean | undefined;

/** Configuration for {@link SecurityCenterClient}. */
export interface SecurityCenterClientOptions {
  /** API root, defaults to `https://securitycenter.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access-token supplier, invoked before every request (supports refresh). */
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
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query parameters; `undefined` values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON body, or a raw `BodyInit` value. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class SecurityCenterApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SecurityCenterApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://securitycenter.googleapis.com";

function assertHeaderSafe(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name for use in a path segment.
 *
 * Resource names legitimately contain `/`, so slashes are preserved as
 * separators while each segment is percent-encoded. Traversal segments,
 * control characters and backslashes are rejected outright.
 */
export function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\")) {
    throw new Error("Path parameter must not contain backslashes");
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Unsafe path segment in parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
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
    return encodeResourceName(String(value));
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
  if (err instanceof SecurityCenterApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Security Command Center API v1. */
export class SecurityCenterClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: SecurityCenterClientOptions = {}) {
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
  async request<T = JsonObject>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof SecurityCenterApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(delay);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderSafe(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, assertHeaderSafe(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertHeaderSafe(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: method === "GET" || method === "HEAD" ? undefined : payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new SecurityCenterApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 10_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `DELETE /v1/{name}` - Deletes a resident SecurityHealthAnalytics custom module. */
  deleteCustomModule(name: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}` - Retrieves an effective SecurityHealthAnalytics custom module. */
  getEffectiveCustomModule(name: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1/{name}` - Updates a finding's external system record. */
  patchExternalSystem(name: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("PATCH", "/v1/{name}", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:cancel` - Cancels a long-running operation. */
  cancelOperation(name: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{name}:cancel", { pathParams: { name }, query });
  }

  /** `POST /v1/{name}:setMute` - Updates the mute state of a finding. */
  setFindingMute(name: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{name}:setMute", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:setState` - Updates the state of a finding. */
  setFindingState(name: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{name}:setState", { pathParams: { name }, body, query });
  }

  /** `GET /v1/{parent}/assets` - Lists an organization's assets. */
  listAssets(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/assets", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/assets:group` - Groups assets by their properties. */
  groupAssets(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/assets:group", { pathParams: { parent }, body, query });
  }

  /** `POST /v1/{parent}/assets:runDiscovery` - Runs asset discovery. */
  runAssetDiscovery(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/assets:runDiscovery", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/attackPaths` - Lists attack paths for simulation results. */
  listAttackPaths(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/attackPaths", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/bigQueryExports` - Lists BigQuery exports. */
  listBigQueryExports(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/bigQueryExports", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/bigQueryExports` - Creates a BigQuery export. */
  createBigQueryExport(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/bigQueryExports", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/customModules` - Lists SecurityHealthAnalytics custom modules. */
  listCustomModules(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/customModules", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/customModules` - Creates a resident custom module. */
  createCustomModule(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/customModules", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/customModules:listDescendant` - Lists descendant custom modules. */
  listDescendantCustomModules(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/customModules:listDescendant", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/customModules:simulate` - Simulates a custom module against a resource. */
  simulateCustomModule(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/customModules:simulate", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/effectiveCustomModules` - Lists effective custom modules. */
  listEffectiveCustomModules(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/effectiveCustomModules", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/findings` - Lists findings. */
  listFindings(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/findings", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/findings` - Creates a finding. */
  createFinding(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/findings", { pathParams: { parent }, body, query });
  }

  /** `POST /v1/{parent}/findings:bulkMute` - Bulk mutes findings matching a filter. */
  bulkMuteFindings(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/findings:bulkMute", { pathParams: { parent }, body, query });
  }

  /** `POST /v1/{parent}/findings:group` - Groups findings by their properties. */
  groupFindings(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/findings:group", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/muteConfigs` - Lists mute configs. */
  listMuteConfigs(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/muteConfigs", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/muteConfigs` - Creates a mute config. */
  createMuteConfig(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/muteConfigs", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/notificationConfigs` - Lists notification configs. */
  listNotificationConfigs(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/notificationConfigs", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/notificationConfigs` - Creates a notification config. */
  createNotificationConfig(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/notificationConfigs", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/resourceValueConfigs` - Lists resource value configs. */
  listResourceValueConfigs(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/resourceValueConfigs", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/resourceValueConfigs:batchCreate` - Batch creates resource value configs. */
  batchCreateResourceValueConfigs(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/resourceValueConfigs:batchCreate", {
      pathParams: { parent },
      body,
      query,
    });
  }

  /** `GET /v1/{parent}/sources` - Lists all sources belonging to an organization. */
  listSources(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/sources", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/sources` - Creates a source. */
  createSource(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}/sources", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{parent}/valuedResources` - Lists valued resources. */
  listValuedResources(parent: string, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("GET", "/v1/{parent}/valuedResources", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}:validateCustomModule` - Validates an Event Threat Detection custom module. */
  validateEventThreatDetectionCustomModule(parent: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{parent}:validateCustomModule", { pathParams: { parent }, body, query });
  }

  /** `POST /v1/{resource}:getIamPolicy` - Gets the IAM policy on a source. */
  getIamPolicy(resource: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, body, query });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the IAM policy on a source. */
  setIamPolicy(resource: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, body, query });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permissions on a source. */
  testIamPermissions(resource: string, body?: unknown, query?: Record<string, QueryValue>): Promise<JsonObject> {
    return this.request("POST", "/v1/{resource}:testIamPermissions", { pathParams: { resource }, body, query });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "deleteCustomModule" },
  { method: "GET", path: "/v1/{name}", operationId: "getEffectiveCustomModule" },
  { method: "PATCH", path: "/v1/{name}", operationId: "patchExternalSystem" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "cancelOperation" },
  { method: "POST", path: "/v1/{name}:setMute", operationId: "setFindingMute" },
  { method: "POST", path: "/v1/{name}:setState", operationId: "setFindingState" },
  { method: "GET", path: "/v1/{parent}/assets", operationId: "listAssets" },
  { method: "POST", path: "/v1/{parent}/assets:group", operationId: "groupAssets" },
  { method: "POST", path: "/v1/{parent}/assets:runDiscovery", operationId: "runAssetDiscovery" },
  { method: "GET", path: "/v1/{parent}/attackPaths", operationId: "listAttackPaths" },
  { method: "GET", path: "/v1/{parent}/bigQueryExports", operationId: "listBigQueryExports" },
  { method: "POST", path: "/v1/{parent}/bigQueryExports", operationId: "createBigQueryExport" },
  { method: "GET", path: "/v1/{parent}/customModules", operationId: "listCustomModules" },
  { method: "POST", path: "/v1/{parent}/customModules", operationId: "createCustomModule" },
  { method: "GET", path: "/v1/{parent}/customModules:listDescendant", operationId: "listDescendantCustomModules" },
  { method: "POST", path: "/v1/{parent}/customModules:simulate", operationId: "simulateCustomModule" },
  { method: "GET", path: "/v1/{parent}/effectiveCustomModules", operationId: "listEffectiveCustomModules" },
  { method: "GET", path: "/v1/{parent}/findings", operationId: "listFindings" },
  { method: "POST", path: "/v1/{parent}/findings", operationId: "createFinding" },
  { method: "POST", path: "/v1/{parent}/findings:bulkMute", operationId: "bulkMuteFindings" },
  { method: "POST", path: "/v1/{parent}/findings:group", operationId: "groupFindings" },
  { method: "GET", path: "/v1/{parent}/muteConfigs", operationId: "listMuteConfigs" },
  { method: "POST", path: "/v1/{parent}/muteConfigs", operationId: "createMuteConfig" },
  { method: "GET", path: "/v1/{parent}/notificationConfigs", operationId: "listNotificationConfigs" },
  { method: "POST", path: "/v1/{parent}/notificationConfigs", operationId: "createNotificationConfig" },
  { method: "GET", path: "/v1/{parent}/resourceValueConfigs", operationId: "listResourceValueConfigs" },
  { method: "POST", path: "/v1/{parent}/resourceValueConfigs:batchCreate", operationId: "batchCreateResourceValueConfigs" },
  { method: "GET", path: "/v1/{parent}/sources", operationId: "listSources" },
  { method: "POST", path: "/v1/{parent}/sources", operationId: "createSource" },
  { method: "GET", path: "/v1/{parent}/valuedResources", operationId: "listValuedResources" },
  { method: "POST", path: "/v1/{parent}:validateCustomModule", operationId: "validateEventThreatDetectionCustomModule" },
  { method: "POST", path: "/v1/{resource}:getIamPolicy", operationId: "getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "testIamPermissions" },
];
