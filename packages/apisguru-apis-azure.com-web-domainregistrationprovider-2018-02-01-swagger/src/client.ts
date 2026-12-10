/**
 * Zero-dependency TypeScript SDK for the Azure DomainRegistrationProvider API
 * (`apisguru-apis-azure.com-web-domainregistrationprovider-2018-02-01-swagger`).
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
    path: "/providers/Microsoft.DomainRegistration/operations",
    operationId: "DomainRegistrationProvider_ListOperations",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Metadata about an operation used for display in the Azure portal. */
export interface Display {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Log definition of a single resource metric. */
export interface LogSpecification {
  readonly blobDuration?: string;
  readonly displayName?: string;
  readonly name?: string;
}

/** Retention policy of a resource metric. */
export interface MetricAvailability {
  readonly blobDuration?: string;
  readonly timeGrain?: string;
}

/** Dimension of a resource metric, e.g. instance name for HTTP requests. */
export interface Dimension {
  readonly displayName?: string;
  readonly internalName?: string;
  readonly name?: string;
  readonly toBeExportedForShoebox?: boolean;
}

/** Definition of a single resource metric. */
export interface MetricSpecification {
  readonly aggregationType?: string;
  readonly availabilities?: readonly MetricAvailability[];
  readonly category?: string;
  readonly dimensions?: readonly Dimension[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly enableRegionalMdmAccount?: boolean;
  readonly fillGapWithZero?: boolean;
  readonly isInternal?: boolean;
  readonly metricFilterPattern?: string;
  readonly name?: string;
  readonly sourceMdmAccount?: string;
  readonly sourceMdmNamespace?: string;
  readonly supportsInstanceLevelAggregation?: boolean;
  readonly unit?: string;
}

/** Resource metrics service provided by the Microsoft.Insights resource provider. */
export interface ServiceSpecification {
  readonly logSpecifications?: readonly LogSpecification[];
  readonly metricSpecifications?: readonly MetricSpecification[];
}

/** Properties available for a Microsoft.Web resource provider operation. */
export interface OperationProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** Description of an operation available for the Microsoft.Web resource provider. */
export interface Operation {
  readonly display?: Display;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** Collection of Azure resource manager operation metadata. */
export interface CsmOperationCollection {
  readonly nextLink?: string;
  readonly value: readonly Operation[];
}

/** Detailed error entry. */
export interface ErrorEntity {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error model used by the App Service error response. */
export interface ErrorModel {
  readonly code?: string;
  readonly details?: readonly ErrorEntity[];
  readonly innererror?: string;
  readonly message?: string;
  readonly target?: string;
}

/** App Service error response. */
export interface AppServiceErrorResponse {
  readonly error?: ErrorModel;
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

/** Options accepted by `listOperations`. */
export interface ListOperationsParams {
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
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

/**
 * Typed client for the Azure DomainRegistrationProvider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.listOperations();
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
   * `GET /providers/Microsoft.DomainRegistration/operations` — implements the Csm
   * operations API exposing the available Csm APIs under the resource provider.
   */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<CsmOperationCollection> {
    return this.request<CsmOperationCollection>(
      "GET",
      "/providers/Microsoft.DomainRegistration/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Alias of {@link listOperations} matching the spec `operationId`. */
  async domainRegistrationProviderListOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<CsmOperationCollection> {
    return this.listOperations(params, options);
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
