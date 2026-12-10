/**
 * Zero-dependency TypeScript SDK for the Azure API Management TagResource API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-20`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources",
    operationId: "TagResource_ListByService",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A tag attached to an API Management entity. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly displayName?: string;
}

/** API entity referenced by a tag resource association. */
export interface TagResourceApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly serviceUrl?: string;
  readonly revision?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly apiVersionSetId?: string;
  readonly subscriptionKeyParameterNames?: Record<string, unknown>;
  readonly type?: string;
}

/** Operation entity referenced by a tag resource association. */
export interface TagResourceOperationContract {
  readonly id?: string;
  readonly name?: string;
  readonly method?: string;
  readonly urlTemplate?: string;
  readonly displayName?: string;
  readonly description?: string;
}

/** Product entity referenced by a tag resource association. */
export interface TagResourceProductContract {
  readonly id?: string;
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly terms?: string;
  readonly subscriptionRequired?: boolean;
  readonly approvalRequired?: boolean;
  readonly state?: string;
}

/** Subscription entity referenced by a tag resource association. */
export interface TagResourceSubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly displayName?: string;
  readonly state?: string;
}

/** A resource associated with a tag, as returned by `TagResource_ListByService`. */
export interface TagResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly tag?: TagContract;
    readonly api?: TagResourceApiContract;
    readonly operation?: TagResourceOperationContract;
    readonly product?: TagResourceProductContract;
    readonly subscription?: TagResourceSubscriptionContract;
  };
}

/** Paged collection of tag resources. */
export interface TagResourceCollection {
  readonly value?: readonly TagResourceContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listTagResources}. */
export interface ListTagResourcesParams {
  /** Subscription identifier (GUID). */
  subscriptionId: string;
  /** Resource group name. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
  /** OData filter, e.g. `name eq 'prod'`. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value (default `2021-04-01-preview`). */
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TAG_RESOURCES_PATH = SDK_ENDPOINTS[0]?.path ?? "";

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

/** Percent-encode one path segment, rejecting traversal attempts. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\/\\]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management TagResource API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listTagResources({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg-apim",
 *   serviceName: "apim-prod",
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

  /**
   * `GET .../service/{serviceName}/tagResources` (`TagResource_ListByService`) —
   * lists a collection of resources associated with tags.
   */
  async listTagResources(
    params: ListTagResourcesParams,
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    const path = TAG_RESOURCES_PATH.replace("{subscriptionId}", segment(params.subscriptionId))
      .replace("{resourceGroupName}", segment(params.resourceGroupName))
      .replace("{serviceName}", segment(params.serviceName));
    return this.request<TagResourceCollection>(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": this.apiVersion,
      },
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
