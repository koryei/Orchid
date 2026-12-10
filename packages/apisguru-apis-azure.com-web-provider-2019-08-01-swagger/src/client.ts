/**
 * Zero-dependency TypeScript SDK for the Azure App Service Web Provider API
 * (`apisguru-apis-azure.com-web-provider-2019-08-01-swagger`).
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
    path: "/providers/Microsoft.Web/availableStacks",
    operationId: "Provider_GetAvailableStacks",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Web/operations",
    operationId: "Provider_ListOperations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
    operationId: "Provider_GetAvailableStacksOnPrem",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system selector accepted by the available-stacks operations. */
export type OsTypeSelected = "Windows" | "Linux" | "WindowsFunctions" | "LinuxFunctions";

/** Application stack major version. */
export interface StackMajorVersion {
  readonly displayVersion?: string;
  readonly runtimeVersion?: string;
  readonly isDefault?: boolean;
  readonly minorVersions?: readonly StackMinorVersion[];
  readonly applicationInsights?: boolean;
  readonly isPreview?: boolean;
  readonly isDeprecated?: boolean;
  readonly isHidden?: boolean;
}

/** Application stack minor version. */
export interface StackMinorVersion {
  readonly displayVersion?: string;
  readonly runtimeVersion?: string;
  readonly isDefault?: boolean;
  readonly isRemoteDebuggingEnabled?: boolean;
}

/** Application stack descriptor. */
export interface ApplicationStack {
  readonly name?: string;
  readonly display?: string;
  readonly dependency?: string;
  readonly majorVersions?: readonly StackMajorVersion[];
  readonly frameworks?: readonly ApplicationStack[];
}

/** Azure proxy-only resource wrapping an {@link ApplicationStack}. */
export interface ApplicationStackResource {
  readonly id?: string;
  readonly name?: string;
  readonly kind?: string;
  readonly type?: string;
  readonly properties?: ApplicationStack;
}

/** Paged collection of application stacks. */
export interface ApplicationStackCollection {
  readonly value: readonly ApplicationStackResource[];
  readonly nextLink?: string;
}

/** Portal metadata for a resource provider operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** Retention policy of a resource metric. */
export interface MetricAvailability {
  readonly timeGrain?: string;
  readonly blobDuration?: string;
}

/** Dimension of a resource metric. */
export interface MetricDimension {
  readonly name?: string;
  readonly displayName?: string;
  readonly internalName?: string;
  readonly toBeExportedForShoebox?: boolean;
}

/** Definition of a single resource metric. */
export interface MetricSpecification {
  readonly name?: string;
  readonly displayName?: string;
  readonly displayDescription?: string;
  readonly unit?: string;
  readonly aggregationType?: string;
  readonly availabilities?: readonly MetricAvailability[];
  readonly dimensions?: readonly MetricDimension[];
  readonly fillGapWithZero?: boolean;
  readonly enableRegionalMdmAccount?: boolean;
  readonly isInternal?: boolean;
  readonly metricFilterPattern?: string;
  readonly sourceMdmAccount?: string;
  readonly sourceMdmNamespace?: string;
  readonly supportedTimeGrainTypes?: readonly string[];
  readonly supportsInstanceLevelAggregation?: boolean;
}

/** Log definition of a single resource metric. */
export interface LogSpecification {
  readonly name?: string;
  readonly displayName?: string;
  readonly blobDuration?: string;
}

/** Resource metrics service provided by Microsoft.Insights. */
export interface ServiceSpecification {
  readonly metricSpecifications?: readonly MetricSpecification[];
  readonly logSpecifications?: readonly LogSpecification[];
}

/** Properties available for a Microsoft.Web resource provider operation. */
export interface OperationProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** Description of an operation available for the Microsoft.Web provider. */
export interface ProviderOperation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** Collection of Azure resource manager operation metadata. */
export interface OperationCollection {
  readonly value: readonly ProviderOperation[];
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.getAvailableStacks}. */
export interface AvailableStacksParams {
  readonly osTypeSelected?: OsTypeSelected;
  readonly apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getAvailableStacksOnPrem}. */
export interface AvailableStacksOnPremParams extends AvailableStacksParams {
  readonly subscriptionId: string;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams {
  readonly apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Default `api-version` query value (default `2019-08-01`). */
  readonly apiVersion?: string;
  /** Optional OAuth2 bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function resolvePath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure App Service Web Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const stacks = await client.getAvailableStacks({ osTypeSelected: "Linux" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET /providers/Microsoft.Web/availableStacks` — available frameworks and versions. */
  async getAvailableStacks(
    params: AvailableStacksParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationStackCollection> {
    return this.request<ApplicationStackCollection>(
      "GET",
      "/providers/Microsoft.Web/availableStacks",
      {},
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        osTypeSelected: params.osTypeSelected,
      },
      options
    );
  }

  /** `GET /providers/Microsoft.Web/operations` — every Microsoft.Web operation. */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<OperationCollection> {
    return this.request<OperationCollection>(
      "GET",
      "/providers/Microsoft.Web/operations",
      {},
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks` — on-prem stacks. */
  async getAvailableStacksOnPrem(
    params: AvailableStacksOnPremParams,
    options: RequestOptions = {}
  ): Promise<ApplicationStackCollection> {
    return this.request<ApplicationStackCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
      { subscriptionId: params.subscriptionId },
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        osTypeSelected: params.osTypeSelected,
      },
      options
    );
  }

  /** Follow a `nextLink` returned by a paged operation, enforcing same-origin. */
  async nextPage<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(nextLink, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.send<T>("GET", url, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const path = resolvePath(pathTemplate, pathParams);
    return this.send<T>(method, this.buildUrl(path, query), options);
  }

  private async send<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
