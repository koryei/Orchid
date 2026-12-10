/**
 * Zero-dependency TypeScript SDK for the groov View Public API
 * (`apisguru-apis-opto22.com-groov-r4.2a-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Nothing is imported from npm.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the groov View OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/info", operationId: "groovInfo" },
  { method: "GET", path: "/v1/data-store/devices", operationId: "listDevices" },
  { method: "GET", path: "/v1/data-store/devices/{id}/tags", operationId: "listDeviceTags" },
  { method: "POST", path: "/v1/data-store/read", operationId: "batchReadTags" },
  { method: "GET", path: "/v1/data-store/read/{id}", operationId: "readTag" },
  { method: "GET", path: "/v1/data-store/tags", operationId: "listAllTags" },
  { method: "POST", path: "/v1/data-store/write/{id}", operationId: "writeTag" },
  { method: "GET", path: "/v1/logging/groovLogs.json", operationId: "downloadLogJson" },
  { method: "GET", path: "/v1/logging/groovLogs.txt", operationId: "downloadLogText" },
  { method: "GET", path: "/whoami", operationId: "whoAmI" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Data type of a data store tag. */
export type TagDataType =
  | "boolean"
  | "integer"
  | "float"
  | "string"
  | "booleanArray"
  | "integerArray"
  | "floatArray"
  | "stringArray";

/** Log verbosity accepted by the log download endpoints. */
export type LogLevel = "TRACE" | "DEBUG" | "INFO" | "WARN" | "ERROR" | "FATAL";

/** Information about the groov View installation (`GET /info`). */
export interface GroovInfo {
  readonly currentApiVersion: number;
  readonly minimumApiVersion: number;
  readonly groovAdminVersion: string;
  readonly groovBoxDescription: string;
  readonly groovNodeRedVersion: string;
  readonly isGroovBox: boolean;
  readonly isGroovBoxSetup: boolean;
  readonly isLicenseValid: boolean;
  readonly licenseType: string;
  readonly shouldShowTrialDialog: boolean;
  readonly timezoneName: string;
  readonly timezoneOffset: number;
  readonly trialPeriodExpiration: number;
  readonly warVersion: string;
}

/** The authenticated user (`GET /whoami`). */
export interface User {
  readonly id: number;
  readonly username: string;
  readonly email: string;
  readonly role: string;
  readonly apiKey: string;
  readonly groups: readonly number[];
  readonly needsPasswordChange: boolean;
}

/** A Data Store device inside a groov View project. */
export interface DataStoreDevice {
  readonly id: number;
  readonly name: string;
  readonly deviceType?: string;
}

/** A tag defined in the project's data store. */
export interface TagDefinition {
  readonly id: number;
  readonly deviceId: number;
  readonly name: string;
  readonly dataType: TagDataType;
  readonly length?: number;
}

/** A tag value discriminator envelope returned by the read endpoints. */
export interface TagValue {
  readonly valueType: string;
  readonly value?: unknown;
  readonly errorCode?: string;
  readonly errorMessage?: string;
}

/** Reference to a tag (optionally an array window) used by batch reads. */
export interface TagReference {
  readonly id: number;
  readonly index?: number;
  readonly count?: number;
}

/** Parameters accepted by {@link OrchidClient.readTag}. */
export interface ReadTagParams {
  /** Table index to start reading at (default 0). */
  index?: number;
  /** Number of elements to read from a table (default 1). */
  count?: number;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.writeTag}. */
export interface WriteTagParams {
  /** For array tags, the index to write the value to (default 0). */
  index?: number;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Query parameters accepted by the log download endpoints. */
export interface LogQuery {
  /** How verbose the log should be (default INFO). */
  minimumLogLevel?: LogLevel;
  /** Earliest time to include, milliseconds since January 1 1970 UTC. */
  lastTimestamp?: number;
  /** Optional string to search for in the log. */
  filter?: string;
}

/** Parameters carrying an optional per-call API key. */
export interface AuthParams {
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL (`/api`). */
  baseUrl?: string;
  /** API key sent as the `api_key` query parameter. */
  apiKey?: string;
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

interface RequestSpec {
  method: string;
  path: string;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
  responseType?: "json" | "text";
}

const DEFAULT_BASE_URL = "https://opto22.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: number | string, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[/\\?#%]/.test(raw) || raw.includes("..") || /[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Invalid path parameter ${name}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function tryParse(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function logQueryParams(query: LogQuery): Record<string, QueryValue> {
  return {
    "minimum-log-level": query.minimumLogLevel,
    "last-timestamp": query.lastTimestamp,
    filter: query.filter,
  };
}

/**
 * Typed client for the groov View Public API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "secret", baseUrl: "https://groov.local/api" });
 * const info = await client.groovInfo();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /info` — information about groov View. No authorization required. */
  async groovInfo(options: RequestOptions = {}): Promise<GroovInfo> {
    return this.request<GroovInfo>({ method: "GET", path: "/info", options });
  }

  /** `GET /v1/data-store/devices` — devices available in the data store. */
  async listDevices(params: AuthParams = {}, options: RequestOptions = {}): Promise<DataStoreDevice[]> {
    return this.request<DataStoreDevice[]>({
      method: "GET",
      path: "/v1/data-store/devices",
      query: this.auth(params),
      options,
    });
  }

  /** `GET /v1/data-store/devices/{id}/tags` — tags of the given device. */
  async listDeviceTags(
    id: number,
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<TagDefinition[]> {
    return this.request<TagDefinition[]>({
      method: "GET",
      path: `/v1/data-store/devices/${pathSegment(id, "id")}/tags`,
      query: this.auth(params),
      options,
    });
  }

  /** `POST /v1/data-store/read` — read selected tags from the data store. */
  async batchReadTags(
    tags: readonly TagReference[],
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<TagValue[]> {
    return this.request<TagValue[]>({
      method: "POST",
      path: "/v1/data-store/read",
      query: this.auth(params),
      body: tags,
      options,
    });
  }

  /** `GET /v1/data-store/read/{id}` — current value of a single tag. */
  async readTag(id: number, params: ReadTagParams = {}, options: RequestOptions = {}): Promise<TagValue> {
    return this.request<TagValue>({
      method: "GET",
      path: `/v1/data-store/read/${pathSegment(id, "id")}`,
      query: { index: params.index, count: params.count, ...this.auth(params) },
      options,
    });
  }

  /** `GET /v1/data-store/tags` — every data store tag in the project. */
  async listAllTags(params: AuthParams = {}, options: RequestOptions = {}): Promise<TagDefinition[]> {
    return this.request<TagDefinition[]>({
      method: "GET",
      path: "/v1/data-store/tags",
      query: this.auth(params),
      options,
    });
  }

  /** `POST /v1/data-store/write/{id}` — write a new value to the given tag. */
  async writeTag(
    id: number,
    value: string | number | boolean,
    params: WriteTagParams = {},
    options: RequestOptions = {}
  ): Promise<TagValue> {
    return this.request<TagValue>({
      method: "POST",
      path: `/v1/data-store/write/${pathSegment(id, "id")}`,
      query: { value: String(value), index: params.index, ...this.auth(params) },
      options,
    });
  }

  /** `GET /v1/logging/groovLogs.json` — the complete log as JSON. */
  async downloadLogJson(
    query: LogQuery = {},
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>({
      method: "GET",
      path: "/v1/logging/groovLogs.json",
      query: { ...logQueryParams(query), ...this.auth(params) },
      options,
      responseType: "text",
    });
  }

  /** `GET /v1/logging/groovLogs.txt` — the complete log as plain text. */
  async downloadLogText(
    query: LogQuery = {},
    params: AuthParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>({
      method: "GET",
      path: "/v1/logging/groovLogs.txt",
      query: { ...logQueryParams(query), ...this.auth(params) },
      options,
      responseType: "text",
    });
  }

  /** `GET /whoami` — information about the authenticated user. */
  async whoAmI(params: AuthParams = {}, options: RequestOptions = {}): Promise<User> {
    return this.request<User>({
      method: "GET",
      path: "/whoami",
      query: this.auth(params),
      options,
    });
  }

  private auth(params: AuthParams): Record<string, QueryValue> {
    return { api_key: params.apiKey ?? this.apiKey };
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const url = this.buildUrl(spec.path, spec.query);
    const responseType = spec.responseType ?? "json";
    const signal = spec.options?.signal;
    let attempt = 0;

    while (attempt <= this.maxRetries) {
      if (isAborted(signal)) {
        throw new Error(`Request aborted: ${spec.method} ${spec.path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", responseType === "text" ? "text/plain, application/json" : "application/json");
        let payload: string | undefined;
        if (spec.body !== undefined) {
          payload = JSON.stringify(spec.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return (responseType === "text" ? text : parseJson(text)) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          tryParse(text)
        );
      } catch (error) {
        if (error instanceof ApiError || isAborted(signal)) {
          throw error;
        }
        attempt += 1;
        if (attempt > this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      }
    }

    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
