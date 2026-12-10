/**
 * Zero-dependency TypeScript SDK for the Azure FeatureClient (AFEC) API
 * (`apisguru-apis-azure.com-resources-features-2015-12-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Features/operations", operationId: "ListOperations" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/features",
    operationId: "Features_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features",
    operationId: "Features_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}",
    operationId: "Features_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Features/providers/{resourceProviderNamespace}/features/{featureName}/register",
    operationId: "Features_Register",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Registration state of a preview feature for a subscription. */
export interface FeatureProperties {
  readonly state?: string;
}

/** Previewed feature information. */
export interface FeatureResult {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: FeatureProperties;
  readonly type?: string;
}

/** List of previewed features. */
export interface FeatureOperationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly FeatureResult[];
}

/** Display metadata of a Microsoft.Features operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Microsoft.Features operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Microsoft.Features operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (default `2015-12-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  /** Overrides the client-level `api-version`. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams {
  apiVersion?: string;
}

/** Parameters accepted by subscription-scoped feature operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters accepted by provider-scoped feature operations. */
export interface ProviderFeaturesParams extends SubscriptionParams {
  resourceProviderNamespace: string;
}

/** Parameters accepted by single-feature operations. */
export interface FeatureParams extends ProviderFeaturesParams {
  featureName: string;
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
const DEFAULT_API_VERSION = "2015-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  if (value.length === 0 || /[/\\?#]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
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

function featurePath(subscriptionId: string, namespace: string, featureName?: string): string {
  const base = `/subscriptions/${segment(subscriptionId, "subscriptionId")}/providers/Microsoft.Features/providers/${segment(
    namespace,
    "resourceProviderNamespace"
  )}/features`;
  if (featureName === undefined) {
    return base;
  }
  return `${base}/${segment(featureName, "featureName")}`;
}

/**
 * Typed client for the Azure FeatureClient (AFEC) API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const features = await client.featuresListAll({ subscriptionId: "subid" });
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

  /** `GET /providers/Microsoft.Features/operations` — available Microsoft.Features operations. */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Features/operations",
      { "api-version": params.apiVersion ?? options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Features/features` — all preview features for a subscription. */
  async featuresListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<FeatureOperationsListResult> {
    return this.request<FeatureOperationsListResult>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Features/features`,
      { "api-version": params.apiVersion ?? options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../providers/{resourceProviderNamespace}/features` — preview features of a provider namespace. */
  async featuresList(
    params: ProviderFeaturesParams,
    options: RequestOptions = {}
  ): Promise<FeatureOperationsListResult> {
    return this.request<FeatureOperationsListResult>(
      "GET",
      featurePath(params.subscriptionId, params.resourceProviderNamespace),
      { "api-version": params.apiVersion ?? options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../features/{featureName}` — the preview feature with the specified name. */
  async featuresGet(params: FeatureParams, options: RequestOptions = {}): Promise<FeatureResult> {
    return this.request<FeatureResult>(
      "GET",
      featurePath(params.subscriptionId, params.resourceProviderNamespace, params.featureName),
      { "api-version": params.apiVersion ?? options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `POST .../features/{featureName}/register` — registers the preview feature for the subscription. */
  async featuresRegister(params: FeatureParams, options: RequestOptions = {}): Promise<FeatureResult> {
    return this.request<FeatureResult>(
      "POST",
      `${featurePath(params.subscriptionId, params.resourceProviderNamespace, params.featureName)}/register`,
      { "api-version": params.apiVersion ?? options.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
