/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Diagnostic Settings
 * Categories API (`apisguru-apis-azure.com-monitor-diagnosticssettingscategories_api-2017-05-01-preview-swagg`).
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
  {
    method: "GET",
    path: "/{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories",
    operationId: "DiagnosticSettingsCategory_List",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories/{name}",
    operationId: "DiagnosticSettingsCategory_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of the diagnostic settings category. */
export type CategoryType = "Metrics" | "Logs";

/** The diagnostic settings category payload. */
export interface DiagnosticSettingsCategory {
  readonly categoryType?: CategoryType;
}

/** A proxy-only Azure resource envelope. */
export interface ProxyOnlyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The diagnostic settings category resource. */
export interface DiagnosticSettingsCategoryResource extends ProxyOnlyResource {
  readonly properties?: DiagnosticSettingsCategory;
}

/** Represents a collection of diagnostic setting category resources. */
export interface DiagnosticSettingsCategoryResourceCollection {
  readonly value?: readonly DiagnosticSettingsCategoryResource[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by `DiagnosticSettingsCategory_List`. */
export interface DiagnosticSettingsCategoryListParams {
  /** The identifier of the resource. */
  resourceUri: string;
  apiVersion?: string;
}

/** Options accepted by `DiagnosticSettingsCategory_Get`. */
export interface DiagnosticSettingsCategoryGetParams extends DiagnosticSettingsCategoryListParams {
  /** The name of the diagnostic setting. */
  name: string;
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
const DEFAULT_API_VERSION = "2017-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RESOURCE_URI_PATTERN = /^[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * ARM resource identifiers are `x-ms-skip-url-encoding`, so their slashes stay
 * literal. The value is validated against a strict allow-list to block path
 * traversal, CRLF injection and query smuggling.
 */
function encodeResourceUri(value: string): string {
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: resourceUri");
  }
  if (!RESOURCE_URI_PATTERN.test(trimmed) || trimmed.split("/").includes("..")) {
    throw new Error("Invalid resourceUri: only [A-Za-z0-9._~-/] segments are allowed");
  }
  return trimmed;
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
 * Typed client for the Azure Monitor Diagnostic Settings Categories API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const categories = await client.diagnosticSettingsCategoryList({
 *   resourceUri: "subscriptions/s/resourcegroups/g/providers/microsoft.logic/workflows/w",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /**
   * `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories`
   * — lists the diagnostic settings categories for the specified resource.
   */
  async diagnosticSettingsCategoryList(
    params: DiagnosticSettingsCategoryListParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticSettingsCategoryResourceCollection> {
    return this.request<DiagnosticSettingsCategoryResourceCollection>(
      "GET",
      `/providers/microsoft.insights/diagnosticSettingsCategories`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params,
      options
    );
  }

  /**
   * `GET /{resourceUri}/providers/microsoft.insights/diagnosticSettingsCategories/{name}`
   * — gets the diagnostic settings category for the specified resource.
   */
  async diagnosticSettingsCategoryGet(
    params: DiagnosticSettingsCategoryGetParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticSettingsCategoryResource> {
    return this.request<DiagnosticSettingsCategoryResource>(
      "GET",
      `/providers/microsoft.insights/diagnosticSettingsCategories/${encodeSegment(params.name, "name")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params,
      options
    );
  }

  private async request<T>(
    method: string,
    suffix: string,
    query: Record<string, QueryValue>,
    params: DiagnosticSettingsCategoryListParams,
    options: RequestOptions
  ): Promise<T> {
    const path = `/${encodeResourceUri(params.resourceUri)}${suffix}`;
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
