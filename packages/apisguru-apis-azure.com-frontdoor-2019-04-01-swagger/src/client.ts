/**
 * Zero-dependency TypeScript SDK for the Azure Front Door management API
 * (`apisguru-apis-azure.com-frontdoor-2019-04-01-swagger`).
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
  { method: "POST", path: "/providers/Microsoft.Network/checkFrontDoorNameAvailability", operationId: "CheckFrontDoorNameAvailability" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability", operationId: "CheckFrontDoorNameAvailabilityWithSubscription" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors", operationId: "FrontDoors_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors", operationId: "FrontDoors_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}", operationId: "FrontDoors_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}", operationId: "FrontDoors_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}", operationId: "FrontDoors_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints", operationId: "FrontendEndpoints_ListByFrontDoor" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}", operationId: "FrontendEndpoints_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps", operationId: "FrontendEndpoints_DisableHttps" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps", operationId: "FrontendEndpoints_EnableHttps" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge", operationId: "Endpoints_PurgeContent" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain", operationId: "FrontDoors_ValidateCustomDomain" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object exchanged with the management API. */
export type JsonObject = Record<string, unknown>;

/** Path parameters shared by the Front Door resource endpoints. */
export interface FrontDoorPath {
  subscriptionId: string;
  resourceGroupName: string;
  frontDoorName: string;
}

/** Path parameters shared by the frontend endpoint resources. */
export interface FrontendEndpointPath extends FrontDoorPath {
  frontendEndpointName: string;
}

/** Input of CheckNameAvailability. */
export interface CheckNameAvailabilityInput {
  name: string;
  type: "Microsoft.Network/frontDoors" | "Microsoft.Network/frontDoors/frontendEndpoints";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Resource API version query value (default `2019-04-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Subscription id applied when a call omits it. */
  subscriptionId?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (trimmed === "." || trimmed === ".." || /[\\/]/.test(trimmed)) {
    throw new Error(`Invalid path parameter (path traversal blocked): ${trimmed}`);
  }
  return encodeURIComponent(trimmed);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Front Door management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const door = await client.getFrontDoor({ subscriptionId, resourceGroupName, frontDoorName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** `POST /providers/Microsoft.Network/checkFrontDoorNameAvailability` */
  async checkFrontDoorNameAvailability(
    input: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      {},
      input,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability` */
  async checkFrontDoorNameAvailabilityWithSubscription(
    input: CheckNameAvailabilityInput,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const sub = this.requireSubscription(subscriptionId);
    return this.request<JsonObject>(
      "POST",
      `/subscriptions/${encodePathSegment(sub)}/providers/Microsoft.Network/checkFrontDoorNameAvailability`,
      {},
      input,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors` */
  async listFrontDoors(subscriptionId?: string, options: RequestOptions = {}): Promise<JsonObject> {
    const sub = this.requireSubscription(subscriptionId);
    return this.request<JsonObject>(
      "GET",
      `/subscriptions/${encodePathSegment(sub)}/providers/Microsoft.Network/frontDoors`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors` */
  async listFrontDoorsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.collectionPath(subscriptionId, resourceGroupName), {}, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}` */
  async deleteFrontDoor(path: FrontDoorPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.itemPath(path), {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}` */
  async getFrontDoor(path: FrontDoorPath, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.itemPath(path), {}, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}` */
  async createOrUpdateFrontDoor(
    path: FrontDoorPath,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", this.itemPath(path), {}, body, options);
  }

  /** `GET .../frontDoors/{frontDoorName}/frontendEndpoints` */
  async listFrontendEndpoints(path: FrontDoorPath, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `${this.itemPath(path)}/frontendEndpoints`, {}, undefined, options);
  }

  /** `GET .../frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}` */
  async getFrontendEndpoint(path: FrontendEndpointPath, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", this.frontendPath(path), {}, undefined, options);
  }

  /** `POST .../frontendEndpoints/{frontendEndpointName}/disableHttps` */
  async disableHttps(path: FrontendEndpointPath, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.frontendPath(path)}/disableHttps`, {}, undefined, options);
  }

  /** `POST .../frontendEndpoints/{frontendEndpointName}/enableHttps` */
  async enableHttps(path: FrontendEndpointPath, body: JsonObject, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.frontendPath(path)}/enableHttps`, {}, body, options);
  }

  /** `POST .../frontDoors/{frontDoorName}/purge` */
  async purgeContent(path: FrontDoorPath, body: JsonObject, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.itemPath(path)}/purge`, {}, body, options);
  }

  /** `POST .../frontDoors/{frontDoorName}/validateCustomDomain` */
  async validateCustomDomain(path: FrontDoorPath, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", `${this.itemPath(path)}/validateCustomDomain`, {}, body, options);
  }

  private requireSubscription(subscriptionId?: string): string {
    const sub = subscriptionId ?? this.subscriptionId;
    if (!sub) {
      throw new Error("subscriptionId is required");
    }
    return sub;
  }

  private collectionPath(subscriptionId: string, resourceGroupName: string): string {
    return `/subscriptions/${encodePathSegment(subscriptionId)}/resourceGroups/${encodePathSegment(
      resourceGroupName
    )}/providers/Microsoft.Network/frontDoors`;
  }

  private itemPath(path: FrontDoorPath): string {
    return `${this.collectionPath(path.subscriptionId, path.resourceGroupName)}/${encodePathSegment(
      path.frontDoorName
    )}`;
  }

  private frontendPath(path: FrontendEndpointPath): string {
    return `${this.itemPath(path)}/frontendEndpoints/${encodePathSegment(path.frontendEndpointName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
