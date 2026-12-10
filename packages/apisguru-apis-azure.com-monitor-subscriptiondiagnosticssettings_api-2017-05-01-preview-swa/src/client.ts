/**
 * Zero-dependency TypeScript SDK for the Azure Monitor Subscription Diagnostics
 * Settings API (`apisguru-apis-azure.com-monitor-subscriptiondiagnosticssettings_api-2017-05-01-preview-swa`).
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
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings",
    operationId: "SubscriptionDiagnosticSettings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}",
    operationId: "SubscriptionDiagnosticSettings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}",
    operationId: "SubscriptionDiagnosticSettings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}",
    operationId: "SubscriptionDiagnosticSettings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Settings for one subscription diagnostic log category. */
export interface SubscriptionLogSettings {
  readonly category?: string;
  readonly enabled: boolean;
}

/** The subscription diagnostic settings payload. */
export interface SubscriptionDiagnosticSettings {
  readonly eventHubAuthorizationRuleId?: string;
  readonly eventHubName?: string;
  readonly logs?: readonly SubscriptionLogSettings[];
  readonly serviceBusRuleId?: string;
  readonly storageAccountId?: string;
  readonly workspaceId?: string;
}

/** Base shape of a proxy-only Azure resource. */
export interface SubscriptionProxyOnlyResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A subscription diagnostic settings resource. */
export interface SubscriptionDiagnosticSettingsResource extends SubscriptionProxyOnlyResource {
  readonly properties?: SubscriptionDiagnosticSettings;
}

/** A collection of subscription diagnostic settings resources. */
export interface SubscriptionDiagnosticSettingsResourceCollection {
  readonly value?: readonly SubscriptionDiagnosticSettingsResource[];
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

/** Options accepted by `SubscriptionDiagnosticSettings_List`. */
export interface DiagnosticSettingsListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the per-setting operations. */
export interface DiagnosticSettingsParams {
  subscriptionId: string;
  name: string;
  apiVersion?: string;
}

/** Options accepted by `SubscriptionDiagnosticSettings_CreateOrUpdate`. */
export interface DiagnosticSettingsCreateOrUpdateParams extends DiagnosticSettingsParams {
  body: SubscriptionDiagnosticSettingsResource;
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
const SETTINGS_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings";
const SETTING_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings/{name}";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Monitor subscription diagnostic settings API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const settings = await client.subscriptionDiagnosticSettingsList({ subscriptionId });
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
   * `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/diagnosticSettings`
   * — gets the active subscription diagnostic settings list.
   */
  async subscriptionDiagnosticSettingsList(
    params: DiagnosticSettingsListParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionDiagnosticSettingsResourceCollection> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/microsoft.insights/diagnosticSettings";
    return this.request<SubscriptionDiagnosticSettingsResourceCollection>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../diagnosticSettings/{name}` — gets one subscription diagnostic setting. */
  async subscriptionDiagnosticSettingsGet(
    params: DiagnosticSettingsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionDiagnosticSettingsResource> {
    return this.request<SubscriptionDiagnosticSettingsResource>(
      "GET",
      this.settingPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../diagnosticSettings/{name}` — creates or updates a subscription diagnostic setting. */
  async subscriptionDiagnosticSettingsCreateOrUpdate(
    params: DiagnosticSettingsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionDiagnosticSettingsResource> {
    return this.request<SubscriptionDiagnosticSettingsResource>(
      "PUT",
      this.settingPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../diagnosticSettings/{name}` — deletes a subscription diagnostic setting. */
  async subscriptionDiagnosticSettingsDelete(
    params: DiagnosticSettingsParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    await this.request<unknown>(
      "DELETE",
      this.settingPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return undefined;
  }

  private settingPath(params: DiagnosticSettingsParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/microsoft.insights/diagnosticSettings/${encodeSegment(params.name, "name")}`
    );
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
