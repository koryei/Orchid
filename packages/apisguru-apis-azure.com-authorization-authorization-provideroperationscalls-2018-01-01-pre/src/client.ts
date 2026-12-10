/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Management
 * provider operations API
 * (`apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2018-01-01-pre`).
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
    path: "/providers/Microsoft.Authorization/providerOperations",
    operationId: "ProviderOperationsMetadata_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
    operationId: "ProviderOperationsMetadata_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One operation of a resource provider. */
export interface ProviderOperation {
  readonly description?: string;
  readonly displayName?: string;
  readonly isDataAction?: boolean;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** One resource type of a resource provider. */
export interface ResourceType {
  readonly displayName?: string;
  readonly name?: string;
  readonly operations?: readonly ProviderOperation[];
}

/** Provider operations metadata. */
export interface ProviderOperationsMetadata {
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
  readonly operations?: readonly ProviderOperation[];
  readonly resourceTypes?: readonly ResourceType[];
  readonly type?: string;
}

/** Paged list of provider operations metadata. */
export interface ProviderOperationsMetadataListResult {
  readonly nextLink?: string;
  readonly value?: readonly ProviderOperationsMetadata[];
}

/** Parameters accepted by {@link OrchidClient.getProviderOperations}. */
export interface ProviderOperationsParams {
  /** The API version to use for this operation (required by the service). */
  apiVersion: string;
  /** Specifies whether to expand the values (defaults to `resourceTypes`). */
  expand?: string;
}

/** Parameters accepted by {@link OrchidClient.getProviderOperation}. */
export interface ProviderOperationParams extends ProviderOperationsParams {
  /** The namespace of the resource provider. */
  resourceProviderNamespace: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header (Azure AD OAuth2). */
  accessToken?: string;
  /** Async bearer-token provider, useful for short-lived Azure AD tokens. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  /** Default `api-version` used when a call does not provide one. */
  apiVersion?: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Authorization provider operations API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const all = await client.getProviderOperations({ apiVersion: "2018-01-01-preview" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessTokenFn: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly apiVersion: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessTokenFn = options.getAccessToken;
    this.apiVersion = options.apiVersion;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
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
   * `GET /providers/Microsoft.Authorization/providerOperations` —
   * metadata for every resource provider.
   */
  async getProviderOperations(
    params: ProviderOperationsParams,
    options: RequestOptions = {}
  ): Promise<ProviderOperationsMetadataListResult> {
    return this.request<ProviderOperationsMetadataListResult>(
      "GET",
      "/providers/Microsoft.Authorization/providerOperations",
      { "api-version": params.apiVersion || this.apiVersion, "$expand": params.expand },
      options
    );
  }

  /**
   * `GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}` —
   * metadata for one resource provider.
   */
  async getProviderOperation(
    params: ProviderOperationParams,
    options: RequestOptions = {}
  ): Promise<ProviderOperationsMetadata> {
    const namespace = sanitizePathParam(params.resourceProviderNamespace);
    return this.request<ProviderOperationsMetadata>(
      "GET",
      `/providers/Microsoft.Authorization/providerOperations/${namespace}`,
      { "api-version": params.apiVersion || this.apiVersion, "$expand": params.expand },
      options
    );
  }

  private async resolveAuthHeader(): Promise<string | undefined> {
    if (this.getAccessTokenFn) {
      const token = await this.getAccessTokenFn();
      if (token) {
        return `Bearer ${token}`;
      }
    }
    return this.accessToken ? `Bearer ${this.accessToken}` : undefined;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const auth = await this.resolveAuthHeader();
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
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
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
