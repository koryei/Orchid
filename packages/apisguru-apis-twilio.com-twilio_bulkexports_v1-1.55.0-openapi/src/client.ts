/**
 * Zero-dependency TypeScript SDK for the Twilio Bulkexports v1 REST API (1.55.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `TextEncoder`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-twilio.com-twilio_bulkexports_v1-1.55.0-openapi.json`.
 */
import type {
  CreateExportCustomJobRequest,
  DayList,
  ExportConfiguration,
  ExportCustomJob,
  ExportCustomJobList,
  ExportDayInstance,
  ExportJob,
  ExportResource,
  PageQuery,
  UpdateExportConfigurationRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link BulkexportsClient}. */
export interface BulkexportsClientOptions {
  /** API root, defaults to `https://bulkexports.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID (the basic-auth username). */
  accountSid?: string;
  /** Twilio auth token (the basic-auth password). */
  authToken?: string;
  /** Async basic-auth credential supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<{ accountSid: string; authToken: string } | undefined>
    | { accountSid: string; authToken: string }
    | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  form?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class TwilioApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TwilioApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308]);
const DEFAULT_BASE_URL = "https://bulkexports.twilio.com";
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * UTF-8 safe base64 encoder built on `TextEncoder`, so basic-auth headers work
 * identically in browsers, Bun and Node without Buffer or btoa.
 */
export function toBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_ALPHABET.charAt(b0 >> 2);
    out += BASE64_ALPHABET.charAt(((b0 & 3) << 4) | ((b1 ?? 0) >> 4));
    out += b1 === undefined ? "=" : BASE64_ALPHABET.charAt(((b1 & 15) << 2) | ((b2 ?? 0) >> 6));
    out += b2 === undefined ? "=" : BASE64_ALPHABET.charAt(b2 & 63);
  }
  return out;
}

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
  if (err instanceof TwilioApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodeForm(form: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

/** Typed client for the Twilio Bulkexports v1 API. */
export class BulkexportsClient {
  readonly baseUrl: string;
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly getCredentials?: BulkexportsClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: BulkexportsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
          err instanceof TwilioApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const credentials = this.getCredentials ? await this.getCredentials() : undefined;
    const accountSid = credentials?.accountSid ?? this.accountSid;
    const authToken = credentials?.authToken ?? this.authToken;
    if (accountSid !== undefined && authToken !== undefined) {
      headers.set("Authorization", rejectHeaderInjection(`Basic ${toBase64(`${accountSid}:${authToken}`)}`));
    }
    let payload: BodyInit | undefined;
    if (opts.form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = encodeForm(opts.form);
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
      if (REDIRECT_STATUS.has(response.status)) {
        if (parsed === undefined) {
          return { redirect_to: response.headers.get("Location") } as T;
        }
        return parsed as T;
      }
      const error = new TwilioApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Export -------------------------------------------------------------

  /** `GET /v1/Exports/{ResourceType}` - Fetch a specific Export. */
  fetchExport(resourceType: string): Promise<ExportResource> {
    return this.request<ExportResource>("GET", "/v1/Exports/{ResourceType}", {
      pathParams: { ResourceType: resourceType },
    });
  }

  // ---- ExportConfiguration ------------------------------------------------

  /** `GET /v1/Exports/{ResourceType}/Configuration` - Fetch a specific Export Configuration. */
  fetchExportConfiguration(resourceType: string): Promise<ExportConfiguration> {
    return this.request<ExportConfiguration>("GET", "/v1/Exports/{ResourceType}/Configuration", {
      pathParams: { ResourceType: resourceType },
    });
  }

  /** `POST /v1/Exports/{ResourceType}/Configuration` - Update a specific Export Configuration. */
  updateExportConfiguration(
    resourceType: string,
    body: UpdateExportConfigurationRequest = {}
  ): Promise<ExportConfiguration> {
    return this.request<ExportConfiguration>("POST", "/v1/Exports/{ResourceType}/Configuration", {
      pathParams: { ResourceType: resourceType },
      form: { Enabled: body.Enabled, WebhookMethod: body.WebhookMethod, WebhookUrl: body.WebhookUrl },
    });
  }

  // ---- Day ----------------------------------------------------------------

  /** `GET /v1/Exports/{ResourceType}/Days` - Retrieve a list of all Days for a resource. */
  listDay(resourceType: string, query: PageQuery = {}): Promise<DayList> {
    return this.request<DayList>("GET", "/v1/Exports/{ResourceType}/Days", {
      pathParams: { ResourceType: resourceType },
      query: { PageSize: query.PageSize, Page: query.Page, PageToken: query.PageToken },
    });
  }

  /** `GET /v1/Exports/{ResourceType}/Days/{Day}` - Fetch a specific Day. */
  fetchDay(resourceType: string, day: string): Promise<ExportDayInstance> {
    return this.request<ExportDayInstance>("GET", "/v1/Exports/{ResourceType}/Days/{Day}", {
      pathParams: { ResourceType: resourceType, Day: day },
    });
  }

  // ---- ExportCustomJob ----------------------------------------------------

  /** `GET /v1/Exports/{ResourceType}/Jobs` - List the custom export jobs of a resource. */
  listExportCustomJob(resourceType: string, query: PageQuery = {}): Promise<ExportCustomJobList> {
    return this.request<ExportCustomJobList>("GET", "/v1/Exports/{ResourceType}/Jobs", {
      pathParams: { ResourceType: resourceType },
      query: { PageSize: query.PageSize, Page: query.Page, PageToken: query.PageToken },
    });
  }

  /** `POST /v1/Exports/{ResourceType}/Jobs` - Create a custom export job. */
  createExportCustomJob(resourceType: string, body: CreateExportCustomJobRequest): Promise<ExportCustomJob> {
    return this.request<ExportCustomJob>("POST", "/v1/Exports/{ResourceType}/Jobs", {
      pathParams: { ResourceType: resourceType },
      form: {
        StartDay: body.StartDay,
        EndDay: body.EndDay,
        FriendlyName: body.FriendlyName,
        Email: body.Email,
        WebhookMethod: body.WebhookMethod,
        WebhookUrl: body.WebhookUrl,
      },
    });
  }

  // ---- Job ----------------------------------------------------------------

  /** `GET /v1/Exports/Jobs/{JobSid}` - Fetch a single export job. */
  fetchJob(jobSid: string): Promise<ExportJob> {
    return this.request<ExportJob>("GET", "/v1/Exports/Jobs/{JobSid}", { pathParams: { JobSid: jobSid } });
  }

  /** `DELETE /v1/Exports/Jobs/{JobSid}` - Delete an export job. */
  async deleteJob(jobSid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Exports/Jobs/{JobSid}", { pathParams: { JobSid: jobSid } });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Exports/{ResourceType}", operationId: "FetchExport" },
  { method: "GET", path: "/v1/Exports/{ResourceType}/Configuration", operationId: "FetchExportConfiguration" },
  { method: "POST", path: "/v1/Exports/{ResourceType}/Configuration", operationId: "UpdateExportConfiguration" },
  { method: "GET", path: "/v1/Exports/{ResourceType}/Days", operationId: "ListDay" },
  { method: "GET", path: "/v1/Exports/{ResourceType}/Days/{Day}", operationId: "FetchDay" },
  { method: "GET", path: "/v1/Exports/{ResourceType}/Jobs", operationId: "ListExportCustomJob" },
  { method: "POST", path: "/v1/Exports/{ResourceType}/Jobs", operationId: "CreateExportCustomJob" },
  { method: "GET", path: "/v1/Exports/Jobs/{JobSid}", operationId: "FetchJob" },
  { method: "DELETE", path: "/v1/Exports/Jobs/{JobSid}", operationId: "DeleteJob" },
];
