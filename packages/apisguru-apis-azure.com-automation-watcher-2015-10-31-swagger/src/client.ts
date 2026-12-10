/**
 * Zero-dependency TypeScript SDK for the Azure Automation Watcher API
 * (`apisguru-apis-azure.com-automation-watcher-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/watchers";
const WATCHER_PATH = `${WATCHERS_PATH}/{watcherName}`;
const WATCHER_START_PATH = `${WATCHER_PATH}/start`;
const WATCHER_STOP_PATH = `${WATCHER_PATH}/stop`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: WATCHERS_PATH, operationId: "Watcher_ListByAutomationAccount" },
  { method: "DELETE", path: WATCHER_PATH, operationId: "Watcher_Delete" },
  { method: "GET", path: WATCHER_PATH, operationId: "Watcher_Get" },
  { method: "PATCH", path: WATCHER_PATH, operationId: "Watcher_Update" },
  { method: "PUT", path: WATCHER_PATH, operationId: "Watcher_CreateOrUpdate" },
  { method: "POST", path: WATCHER_START_PATH, operationId: "Watcher_Start" },
  { method: "POST", path: WATCHER_STOP_PATH, operationId: "Watcher_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Definition of the watcher properties. */
export interface WatcherProperties {
  readonly creationTime?: string;
  readonly description?: string;
  readonly executionFrequencyInSeconds?: number;
  readonly lastModifiedBy?: string;
  readonly lastModifiedTime?: string;
  readonly scriptName?: string;
  readonly scriptParameters?: Readonly<Record<string, string>>;
  readonly scriptRunOn?: string;
  readonly status?: string;
}

/** Definition of the watcher type. */
export interface Watcher {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: WatcherProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The response model for the list watcher operation. */
export interface WatcherListResult {
  readonly nextLink?: string;
  readonly value?: readonly Watcher[];
}

/** The properties of the update watcher operation. */
export interface WatcherUpdateProperties {
  readonly executionFrequencyInSeconds?: number;
}

/** Update parameters for a watcher. */
export interface WatcherUpdateParameters {
  readonly name?: string;
  readonly properties?: WatcherUpdateProperties;
}

/** Path parameters shared by every watcher operation. */
export interface WatcherScope {
  /** Subscription credentials which uniquely identify a Microsoft Azure subscription. */
  subscriptionId: string;
  /** Name of an Azure Resource group. */
  resourceGroupName: string;
  /** The name of the automation account. */
  automationAccountName: string;
  /** Client API version, defaults to `2015-10-31`. */
  apiVersion?: string;
}

/** Path parameters for operations addressing a single watcher. */
export interface WatcherRef extends WatcherScope {
  /** The watcher name. */
  watcherName: string;
}

/** Parameters accepted by {@link OrchidClient.listWatchers}. */
export interface ListWatchersParams extends WatcherScope {
  /** The filter to apply on the operation. */
  filter?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as the `Authorization` header. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2015-10-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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

function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Automation Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const list = await client.listWatchers({ subscriptionId, resourceGroupName, automationAccountName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /watchers` — retrieve a list of watchers. */
  async listWatchers(params: ListWatchersParams, options: RequestOptions = {}): Promise<WatcherListResult> {
    const path = expandPath(WATCHERS_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    });
    return this.request<WatcherListResult>(
      "GET",
      path,
      { "$filter": params.filter, "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET /watchers/{watcherName}` — retrieve the watcher identified by watcher name. */
  async getWatcher(params: WatcherRef, options: RequestOptions = {}): Promise<Watcher> {
    return this.request<Watcher>(
      "GET",
      this.refPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PUT /watchers/{watcherName}` — create the watcher identified by watcher name. */
  async createOrUpdateWatcher(
    params: WatcherRef & { body: Watcher },
    options: RequestOptions = {}
  ): Promise<Watcher> {
    return this.request<Watcher>(
      "PUT",
      this.refPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `PATCH /watchers/{watcherName}` — update the watcher identified by watcher name. */
  async updateWatcher(
    params: WatcherRef & { body: WatcherUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Watcher> {
    return this.request<Watcher>(
      "PATCH",
      this.refPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `DELETE /watchers/{watcherName}` — delete the watcher by name. */
  async deleteWatcher(params: WatcherRef, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.refPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `POST /watchers/{watcherName}/start` — resume the watcher identified by watcher name. */
  async startWatcher(params: WatcherRef, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      expandPath(WATCHER_START_PATH, this.refParams(params)),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `POST /watchers/{watcherName}/stop` — stop the watcher identified by watcher name. */
  async stopWatcher(params: WatcherRef, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      expandPath(WATCHER_STOP_PATH, this.refParams(params)),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  private refParams(params: WatcherRef): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      watcherName: params.watcherName,
    };
  }

  private refPath(params: WatcherRef): string {
    return expandPath(WATCHER_PATH, this.refParams(params));
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
