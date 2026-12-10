/**
 * Zero-dependency TypeScript SDK for the dweet.io API
 * (`apisguru-apis-dweet.io-2.0-swagger`).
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
  { method: "GET", path: "/alert/{who}/when/{thing}/{condition}", operationId: "createAlertGET" },
  { method: "POST", path: "/dweet/for/{thing}", operationId: "post_dweet_for_thing" },
  { method: "POST", path: "/dweet/quietly/for/{thing}", operationId: "post_dweet_quietly_for_thing" },
  { method: "GET", path: "/get/alert/for/{thing}", operationId: "getAlert" },
  { method: "GET", path: "/get/dweets/for/{thing}", operationId: "get_dweets_for_thing" },
  { method: "GET", path: "/get/latest/dweet/for/{thing}", operationId: "getLatestDweet" },
  { method: "GET", path: "/get/stored/alerts/for/{thing}", operationId: "getStoredAlerts" },
  { method: "GET", path: "/get/stored/dweets/for/{thing}", operationId: "get_stored_dweets_for_thing" },
  { method: "GET", path: "/listen/for/dweets/from/{thing}", operationId: "listenForDweets" },
  { method: "GET", path: "/lock/{thing}", operationId: "lockThing" },
  { method: "GET", path: "/remove/alert/for/{thing}", operationId: "removeAlert" },
  { method: "GET", path: "/remove/lock/{lock}", operationId: "removeLock" },
  { method: "GET", path: "/unlock/{thing}", operationId: "unlockThing" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON-compatible value accepted as dweet content. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Generic JSON object returned by dweet.io. */
export interface ApiResponse {
  readonly [key: string]: unknown;
}

/** A single dweet record read back from the service. */
export interface Dweet {
  readonly thing?: string;
  readonly created?: string;
  readonly content?: unknown;
}

/** The standard dweet.io response envelope. */
export interface DweetResponse extends ApiResponse {
  readonly this?: string;
  readonly by?: string;
  readonly the?: string;
  readonly with?: readonly Dweet[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Parameters for `GET /alert/{who}/when/{thing}/{condition}`. */
export interface AlertParams {
  /** Comma separated list of email addresses that receive the alert. */
  who: string;
  /** Unique name of the thing. */
  thing: string;
  /** Condition that returns a string or truthy value when met. */
  condition: string;
  /** Valid key for a locked thing. */
  key: string;
}

/** Parameters for `POST /dweet/for/{thing}` and `POST /dweet/quietly/for/{thing}`. */
export interface DweetParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid key for a locked thing (ignored when the thing is unlocked). */
  key?: string;
  /** JSON value published as the dweet content. */
  content: JsonValue;
}

/** Parameters for `GET /get/dweets/for/{thing}` and the latest-dweet read. */
export interface ThingQueryParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid key for a locked thing (ignored when the thing is unlocked). */
  key?: string;
}

/** Parameters for `GET /get/alert/for/{thing}`. */
export interface AlertKeyParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid key for a locked thing. */
  key: string;
}

/** Parameters for `GET /get/stored/alerts/for/{thing}` and stored dweets. */
export interface StoredParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid key for a locked thing. */
  key: string;
  /** Calendar date (YYYY-MM-DD) to start the query from. */
  date: string;
  /** Hour of day (00-23) limiting the response to one hour. */
  hour?: string;
  /** Response flavour: `csv` or `json`. */
  responseType?: string;
}

/** Parameters for `GET /listen/for/dweets/from/{thing}`. */
export interface ListenParams {
  /** Unique name of the thing to stream dweets from. */
  thing: string;
}

/** Parameters for `GET /lock/{thing}`. */
export interface LockParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid dweet.io lock value. */
  lock: string;
  /** Valid dweet.io master key. */
  key: string;
}

/** Parameters for `GET /remove/alert/for/{thing}`. */
export interface RemoveAlertParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid key for a locked thing. */
  key: string;
}

/** Parameters for `GET /remove/lock/{lock}`. */
export interface RemoveLockParams {
  /** Valid dweet.io lock value. */
  lock: string;
  /** Valid dweet.io master key. */
  key: string;
}

/** Parameters for `GET /unlock/{thing}`. */
export interface UnlockParams {
  /** Unique name of the thing. */
  thing: string;
  /** Valid dweet.io master key. */
  key: string;
}

const DEFAULT_BASE_URL = "https://dweet.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode one path segment, keeping commas readable for comma-separated values. */
function encodeSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2C/gi, ",");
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

/**
 * Typed client for the dweet.io API.
 *
 * @example
 * const client = new OrchidClient();
 * const latest = await client.getLatestDweet({ thing: "my-thing" });
 */
export class OrchidClient {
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

  /** Expand `{name}` placeholders inside an endpoint path template. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeSegment(value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("\\") || relative.split("/").some((segment) => segment === "..")) {
      throw new Error("Path traversal blocked");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /alert/{who}/when/{thing}/{condition}` - create an alert for a thing. */
  async createAlert(params: AlertParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/alert/{who}/when/{thing}/{condition}", {
      who: params.who,
      thing: params.thing,
      condition: params.condition,
    });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  /** `POST /dweet/for/{thing}` - publish a dweet for a thing. */
  async postDweet(params: DweetParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/dweet/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>(
      "POST",
      path,
      { key: params.key },
      JSON.stringify(params.content),
      options
    );
  }

  /** `POST /dweet/quietly/for/{thing}` - publish a dweet without a verbose response. */
  async postDweetQuietly(params: DweetParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/dweet/quietly/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>(
      "POST",
      path,
      { key: params.key },
      JSON.stringify(params.content),
      options
    );
  }

  /** `GET /get/alert/for/{thing}` - read the alert attached to a thing. */
  async getAlert(params: AlertKeyParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/get/alert/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  /** `GET /get/dweets/for/{thing}` - read the last 5 cached dweets for a thing. */
  async getDweets(params: ThingQueryParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/get/dweets/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  /** `GET /get/latest/dweet/for/{thing}` - read the latest dweet for a thing. */
  async getLatestDweet(params: ThingQueryParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/get/latest/dweet/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  /** `GET /get/stored/alerts/for/{thing}` - read stored alerts from long term storage. */
  async getStoredAlerts(params: StoredParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/get/stored/alerts/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>(
      "GET",
      path,
      { key: params.key, date: params.date, hour: params.hour, responseType: params.responseType },
      undefined,
      options
    );
  }

  /** `GET /get/stored/dweets/for/{thing}` - read stored dweets from long term storage. */
  async getStoredDweets(params: StoredParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/get/stored/dweets/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>(
      "GET",
      path,
      { key: params.key, date: params.date, hour: params.hour, responseType: params.responseType },
      undefined,
      options
    );
  }

  /**
   * `GET /listen/for/dweets/from/{thing}` - listen for dweets from a thing.
   * The endpoint streams chunked responses, so the raw response body is returned.
   */
  async listenForDweets(params: ListenParams, options: RequestOptions = {}): Promise<string> {
    const path = this.expandPath("/listen/for/dweets/from/{thing}", { thing: params.thing });
    const response = await this.send("GET", path, {}, undefined, options);
    return response.text();
  }

  /** `GET /lock/{thing}` - reserve and lock a thing. */
  async lockThing(params: LockParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/lock/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>(
      "GET",
      path,
      { lock: params.lock, key: params.key },
      undefined,
      options
    );
  }

  /** `GET /remove/alert/for/{thing}` - remove an alert for a thing. */
  async removeAlert(params: RemoveAlertParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/remove/alert/for/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  /** `GET /remove/lock/{lock}` - remove a lock from a thing. */
  async removeLock(params: RemoveLockParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/remove/lock/{lock}", { lock: params.lock });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  /** `GET /unlock/{thing}` - unlock a thing. */
  async unlockThing(params: UnlockParams, options: RequestOptions = {}): Promise<DweetResponse> {
    const path = this.expandPath("/unlock/{thing}", { thing: params.thing });
    return this.requestJson<DweetResponse>("GET", path, { key: params.key }, undefined, options);
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
    options: RequestOptions
  ): Promise<Response> {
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, false)
        );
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
