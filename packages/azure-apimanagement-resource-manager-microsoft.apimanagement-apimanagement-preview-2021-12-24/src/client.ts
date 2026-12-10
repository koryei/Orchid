/**
 * Zero-dependency TypeScript SDK for the Azure API Management TagResource API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-24`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template of `TagResource_ListByService`. */
export const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAG_RESOURCES_PATH, operationId: "TagResource_ListByService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to an API Management entity attached to a tag. */
export interface TaggedEntityReference {
  readonly id?: string;
  readonly name?: string;
  readonly apiRevision?: string;
  readonly serviceUrl?: string;
  readonly path?: string;
  readonly displayName?: string;
  readonly description?: string;
}

/** One resource associated with a tag. */
export interface TagResourceContract {
  readonly api?: TaggedEntityReference;
  readonly operation?: TaggedEntityReference;
  readonly product?: TaggedEntityReference;
  readonly tag?: TaggedEntityReference;
  readonly name?: string;
}

/** Paged collection returned by `TagResource_ListByService`. */
export interface TagResourceCollection {
  readonly value: readonly TagResourceContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listTagResources}. */
export interface ListTagResourcesParams {
  /** Subscription identifier (path parameter). */
  subscriptionId: string;
  /** Resource group name (path parameter). */
  resourceGroupName: string;
  /** API Management service name (path parameter). */
  serviceName: string;
  /** OData filter expression, e.g. `name eq 'my-tag'`. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** API version query parameter, defaults to `2021-12-01-preview`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token (Azure AD access token) sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

function pathSegment(value: string, name: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(trimmed);
}

function isTagResourceCollection(value: unknown): value is TagResourceCollection {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate: { value?: unknown } = value as { value?: unknown };
  return Array.isArray(candidate.value);
}

/**
 * Typed client for the Azure API Management TagResource API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listTagResources({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET .../tagResources` — lists resources associated with tags. */
  async listTagResources(
    params: ListTagResourcesParams,
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    const path =
      `/subscriptions/${pathSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${pathSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.ApiManagement/service/${pathSegment(params.serviceName, "serviceName")}` +
      `/tagResources`;
    const result = await this.request<unknown>(
      "GET",
      path,
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      },
      options
    );
    if (!isTagResourceCollection(result)) {
      throw new ApiError("Malformed TagResourceCollection payload", 200, result);
    }
    return result;
  }

  /** Follows every `nextLink` and returns the flattened resource list. */
  async listAllTagResources(
    params: ListTagResourcesParams,
    options: RequestOptions = {}
  ): Promise<readonly TagResourceContract[]> {
    const collected: TagResourceContract[] = [];
    let page = await this.listTagResources(params, options);
    collected.push(...page.value);
    let guard = 0;
    while (page.nextLink && guard < 100) {
      guard += 1;
      const next = page.nextLink;
      page = await this.requestPage(next, options);
      collected.push(...page.value);
    }
    return collected;
  }

  private async requestPage(link: string, options: RequestOptions): Promise<TagResourceCollection> {
    const target = new URL(link, this.baseUrl);
    if (target.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const result = await this.requestAbsolute<unknown>("GET", target, options);
    if (!isTagResourceCollection(result)) {
      throw new ApiError("Malformed TagResourceCollection payload", 200, result);
    }
    return result;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.requestAbsolute<T>(method, this.buildUrl(path, query), options);
  }

  private async requestAbsolute<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
