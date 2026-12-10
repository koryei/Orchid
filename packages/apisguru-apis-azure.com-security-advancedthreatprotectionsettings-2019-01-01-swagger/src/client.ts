/**
 * Zero-dependency TypeScript SDK for the Azure Security Center
 * Advanced Threat Protection Settings API
 * (`apisguru-apis-azure.com-security-advancedthreatprotectionsettings-2019-01-01-swagger`).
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
    path: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
    operationId: "AdvancedThreatProtection_Get",
  },
  {
    method: "PUT",
    path: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
    operationId: "AdvancedThreatProtection_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Advanced Threat Protection settings payload. */
export interface AdvancedThreatProtectionProperties {
  /** Indicates whether Advanced Threat Protection is enabled. */
  readonly isEnabled?: boolean;
}

/** The Advanced Threat Protection resource. */
export interface AdvancedThreatProtectionSetting {
  /** Resource Id (read-only, returned by the service). */
  readonly id?: string;
  /** Resource name (read-only, returned by the service). */
  readonly name?: string;
  /** Resource type (read-only, returned by the service). */
  readonly type?: string;
  /** The Advanced Threat Protection settings. */
  readonly properties?: AdvancedThreatProtectionProperties;
}

/** Error detail returned in the `default` error response. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure of the `default` response. */
export interface ErrorResponse {
  readonly error?: ErrorDetail;
}

/** Path parameters shared by every operation. */
export interface SettingPathParams {
  /**
   * The identifier of the resource, e.g.
   * `subscriptions/<sub>/resourceGroups/<rg>/providers/Microsoft.Storage/storageAccounts/<sa>`.
   */
  resourceId: string;
  /** Advanced Threat Protection setting name (`current`). */
  settingName: string;
  /** API version for the operation (defaults to `2019-01-01`). */
  apiVersion?: string;
}

/** Parameters for the create-or-update operation. */
export interface CreateParams extends SettingPathParams {
  /** Advanced Threat Protection settings body. */
  body: AdvancedThreatProtectionSetting;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Default API version from the OpenAPI document. */
export const DEFAULT_API_VERSION = "2019-01-01";

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SETTING_PATH = "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}";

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

/**
 * Encode an Azure resource identifier as a path: each `/`-separated segment is
 * percent-encoded individually so the identifier keeps its hierarchical shape.
 */
function encodeResourceId(resourceId: string): string {
  const trimmed = resourceId.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("resourceId must not be empty");
  }
  return trimmed
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("resourceId must not contain path traversal segments");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function encodeSettingName(settingName: string): string {
  if (settingName.length === 0) {
    throw new Error("settingName must not be empty");
  }
  if (settingName.includes("/") || settingName === "." || settingName === "..") {
    throw new Error("settingName must be a single path segment");
  }
  return encodeURIComponent(settingName);
}

/**
 * Typed client for the Azure Security Center Advanced Threat Protection Settings API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const setting = await client.get({ resourceId: "/subscriptions/.../storageAccounts/sa", settingName: "current" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** Resolve the OpenAPI path template into a concrete request path. */
  settingPath(params: SettingPathParams): string {
    return SETTING_PATH.replace("{resourceId}", encodeResourceId(params.resourceId)).replace(
      "{settingName}",
      encodeSettingName(params.settingName)
    );
  }

  /**
   * `GET /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`
   * — gets the Advanced Threat Protection settings for the specified resource.
   */
  async get(
    params: SettingPathParams,
    options: RequestOptions = {}
  ): Promise<AdvancedThreatProtectionSetting> {
    return this.request<AdvancedThreatProtectionSetting>(
      "GET",
      this.settingPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /**
   * `PUT /{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}`
   * — creates or updates the Advanced Threat Protection settings on a resource.
   */
  async create(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<AdvancedThreatProtectionSetting> {
    return this.request<AdvancedThreatProtectionSetting>(
      "PUT",
      this.settingPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `AdvancedThreatProtection_Create` alias matching the OpenAPI operationId. */
  async createOrUpdate(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<AdvancedThreatProtectionSetting> {
    return this.create(params, options);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
