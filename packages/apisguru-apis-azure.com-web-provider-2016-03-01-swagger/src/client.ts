/**
 * Zero-dependency TypeScript SDK for the Azure Web Provider API
 * (`apisguru-apis-azure.com-web-provider-2016-03-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Web/availableStacks", operationId: "Provider_GetAvailableStacks" },
  { method: "GET", path: "/providers/Microsoft.Web/operations", operationId: "Provider_ListOperations" },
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
export type OsTypeSelected = "Windows" | "Linux";

/** A framework minor version inside a major version of an application stack. */
export interface StackMinorVersion {
  readonly displayVersion?: string;
  readonly isDefault?: boolean;
  readonly runtimeVersion?: string;
}

/** A major version of an application stack. */
export interface StackMajorVersion {
  readonly displayVersion?: string;
  readonly isDefault?: boolean;
  readonly minorVersions?: readonly StackMinorVersion[];
  readonly runtimeVersion?: string;
}

/** One application stack (e.g. `node`, `dotnet`) with its frameworks. */
export interface ApplicationStack {
  readonly dependency?: string;
  readonly display?: string;
  readonly frameworks?: readonly ApplicationStack[];
  readonly majorVersions?: readonly StackMajorVersion[];
  readonly name?: string;
}

/** Paged collection of application stacks. */
export interface ApplicationStackCollection {
  readonly nextLink?: string;
  readonly value: readonly ApplicationStack[];
}

/** Display metadata of an ARM operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Availability window of a metric. */
export interface MetricAvailability {
  readonly blobDuration?: string;
  readonly timeGrain?: string;
}

/** Dimension of a resource metric. */
export interface MetricDimension {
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
  readonly dimensions?: readonly MetricDimension[];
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

/** Resource metrics service specification. */
export interface ServiceSpecification {
  readonly metricSpecifications?: readonly MetricSpecification[];
}

/** Properties of an ARM operation. */
export interface OperationProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** Description of an operation available for the Microsoft.Web resource provider. */
export interface WebOperation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** Collection of Azure resource manager operation metadata. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value: readonly WebOperation[];
}

/** Common Azure ARM query parameters. */
export interface ApiVersionParams {
  /** API version, defaults to `2016-03-01`. */
  apiVersion?: string;
}

/** Parameters accepted by the available-stacks operations. */
export interface AvailableStacksParams extends ApiVersionParams {
  /** Restrict the result to a single operating system. */
  osTypeSelected?: OsTypeSelected;
}

/** Parameters accepted by the on-premises available-stacks operation. */
export interface AvailableStacksOnPremParams extends AvailableStacksParams {
  /** Azure subscription id (GUID). */
  subscriptionId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(name: string, value: string): string {
  if (!/^[A-Za-z0-9._~-]+$/.test(value)) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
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
 * Typed client for the Azure Web Provider API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const stacks = await client.getAvailableStacks({ osTypeSelected: "Linux" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, expanding `{param}` placeholders. */
  buildUrl(
    path: string,
    query?: Record<string, QueryValue>,
    pathParams?: Record<string, string>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const expanded = relative.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(sanitizePathSegment(name, value));
    });
    const url = new URL(`${base}${expanded}`);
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

  /** `GET /providers/Microsoft.Web/availableStacks` — available application frameworks. */
  async getAvailableStacks(
    params: AvailableStacksParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationStackCollection> {
    return this.request<ApplicationStackCollection>(
      "GET",
      "/providers/Microsoft.Web/availableStacks",
      {
        "osTypeSelected": params.osTypeSelected,
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Web/operations` — operations exposed by the resource provider. */
  async listOperations(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Web/operations",
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks` — on-premises stacks. */
  async getAvailableStacksOnPrem(
    params: AvailableStacksOnPremParams,
    options: RequestOptions = {}
  ): Promise<ApplicationStackCollection> {
    return this.request<ApplicationStackCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/availableStacks",
      {
        "osTypeSelected": params.osTypeSelected,
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      },
      { subscriptionId: params.subscriptionId },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    pathParams: Record<string, string> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query, pathParams);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        headers.set("Accept", "application/json");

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
