/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Log Profiles API
 * (`apisguru-apis-azure.com-monitor-logprofiles_api-2016-03-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Log Profiles OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles",
    operationId: "LogProfiles_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
    operationId: "LogProfiles_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
    operationId: "LogProfiles_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
    operationId: "LogProfiles_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
    operationId: "LogProfiles_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Specifies the retention policy for the log. */
export interface RetentionPolicy {
  /** Number of days to retain events; 0 retains them indefinitely. */
  readonly days?: number;
  /** Whether the retention policy is enabled. */
  readonly enabled: boolean;
}

/** The log profile properties. */
export interface LogProfileProperties {
  /** Categories of the logs, e.g. `Write`, `Delete`, `Action`. */
  readonly categories: readonly string[];
  /** Regions for which Activity Log events are stored or streamed. */
  readonly locations: readonly string[];
  /** The retention policy applied to the stored events. */
  readonly retentionPolicy: RetentionPolicy;
  /** Service bus rule id used to stream the Activity Log. */
  readonly serviceBusRuleId?: string;
  /** Resource id of the storage account receiving the Activity Log. */
  readonly storageAccountId?: string;
}

/** An Azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The log profile resource. */
export interface LogProfileResource extends Resource {
  readonly properties: LogProfileProperties;
}

/** The log profile resource for patch operations. */
export interface LogProfileResourcePatch {
  readonly properties?: LogProfileProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Represents a collection of log profiles. */
export interface LogProfileCollection {
  readonly value: readonly LogProfileResource[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link LogProfilesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-03-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Monitor Log Profiles management API.
 *
 * @example
 * const client = new LogProfilesClient({ token: process.env.AZURE_TOKEN });
 * const profiles = await client.listLogProfiles(subscriptionId);
 */
export class LogProfilesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles` - list the log profiles. */
  async listLogProfiles(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<LogProfileCollection> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles", {
      subscriptionId,
    });
    return this.send<LogProfileCollection>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}` - get one log profile. */
  async getLogProfile(
    subscriptionId: string,
    logProfileName: string,
    options: RequestOptions = {}
  ): Promise<LogProfileResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      { subscriptionId, logProfileName }
    );
    return this.send<LogProfileResource>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}` - create or update. */
  async createOrUpdateLogProfile(
    subscriptionId: string,
    logProfileName: string,
    body: LogProfileResource,
    options: RequestOptions = {}
  ): Promise<LogProfileResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      { subscriptionId, logProfileName }
    );
    return this.send<LogProfileResource>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}` - update. */
  async updateLogProfile(
    subscriptionId: string,
    logProfileName: string,
    body: LogProfileResourcePatch,
    options: RequestOptions = {}
  ): Promise<LogProfileResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      { subscriptionId, logProfileName }
    );
    return this.send<LogProfileResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}` - delete. */
  async deleteLogProfile(
    subscriptionId: string,
    logProfileName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/microsoft.insights/logprofiles/{logProfileName}",
      { subscriptionId, logProfileName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new LogProfilesClient(options)`. */
export function createClient(options: ClientOptions = {}): LogProfilesClient {
  return new LogProfilesClient(options);
}
