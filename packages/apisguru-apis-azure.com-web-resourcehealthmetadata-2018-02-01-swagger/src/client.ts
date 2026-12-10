/**
 * Zero-dependency TypeScript SDK for the Azure ResourceHealthMetadata API
 * (`apisguru-apis-azure.com-web-resourcehealthmetadata-2018-02-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata",
    operationId: "ResourceHealthMetadata_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata",
    operationId: "ResourceHealthMetadata_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata",
    operationId: "ResourceHealthMetadata_ListBySite",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata/default",
    operationId: "ResourceHealthMetadata_GetBySite",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata",
    operationId: "ResourceHealthMetadata_ListBySiteSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata/default",
    operationId: "ResourceHealthMetadata_GetBySiteSlot",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ResourceHealthMetadata specific properties. */
export interface ResourceHealthMetadataProperties {
  /** The category that the resource matches in the RHC Policy File. */
  readonly category?: string;
  /** Is there a health signal for the resource. */
  readonly signalAvailability?: boolean;
}

/** Used for getting ResourceHealthCheck settings. */
export interface ResourceHealthMetadata {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ResourceHealthMetadataProperties;
}

/** Collection of resource health metadata. */
export interface ResourceHealthMetadataCollection {
  readonly nextLink?: string;
  readonly value: ResourceHealthMetadata[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** `api-version` query value (default `2018-02-01`). */
  apiVersion?: string;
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

/** Path parameters for site-scoped operations. */
export interface SiteParams {
  subscriptionId: string;
  resourceGroupName: string;
  name: string;
}

/** Path parameters for slot-scoped operations. */
export interface SlotParams extends SiteParams {
  slot: string;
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
 * Typed client for the Azure ResourceHealthMetadata API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const all = await client.list(subscriptionId);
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
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET` resourceHealthMetadata across the whole subscription. */
  async list(subscriptionId: string, options: RequestOptions = {}): Promise<ResourceHealthMetadataCollection> {
    return this.request<ResourceHealthMetadataCollection>(
      `${subPath(subscriptionId)}/providers/Microsoft.Web/resourceHealthMetadata`,
      options
    );
  }

  /** `GET` resourceHealthMetadata across one resource group. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ResourceHealthMetadataCollection> {
    return this.request<ResourceHealthMetadataCollection>(
      `${subPath(subscriptionId)}/resourceGroups/${seg(resourceGroupName)}/providers/Microsoft.Web/resourceHealthMetadata`,
      options
    );
  }

  /** `GET` resourceHealthMetadata collection for a site. */
  async listBySite(params: SiteParams, options: RequestOptions = {}): Promise<ResourceHealthMetadataCollection> {
    return this.request<ResourceHealthMetadataCollection>(`${sitePath(params)}/resourceHealthMetadata`, options);
  }

  /** `GET` the ResourceHealthMetadata category of a site. */
  async getBySite(params: SiteParams, options: RequestOptions = {}): Promise<ResourceHealthMetadata> {
    return this.request<ResourceHealthMetadata>(`${sitePath(params)}/resourceHealthMetadata/default`, options);
  }

  /** `GET` resourceHealthMetadata collection for a site slot. */
  async listBySiteSlot(params: SlotParams, options: RequestOptions = {}): Promise<ResourceHealthMetadataCollection> {
    return this.request<ResourceHealthMetadataCollection>(`${slotPath(params)}/resourceHealthMetadata`, options);
  }

  /** `GET` the ResourceHealthMetadata category of a site slot. */
  async getBySiteSlot(params: SlotParams, options: RequestOptions = {}): Promise<ResourceHealthMetadata> {
    return this.request<ResourceHealthMetadata>(`${slotPath(params)}/resourceHealthMetadata/default`, options);
  }

  /**
   * Follow `nextLink` pagination until the collection is exhausted.
   */
  async listAllPages(
    first: ResourceHealthMetadataCollection,
    options: RequestOptions = {}
  ): Promise<ResourceHealthMetadata[]> {
    const items = [...first.value];
    let next = first.nextLink;
    while (next) {
      const page = await this.requestAbsolute<ResourceHealthMetadataCollection>(next, options);
      items.push(...page.value);
      next = page.nextLink;
    }
    return items;
  }

  private async request<T>(path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });
    return this.send<T>(url, path, options);
  }

  private async requestAbsolute<T>(absolute: string, options: RequestOptions): Promise<T> {
    const url = new URL(absolute);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.send<T>(url, url.pathname, options);
  }

  private async send<T>(url: URL, label: string, options: RequestOptions): Promise<T> {
    const method = "GET";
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${label}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function seg(value: string): string {
  return encodeURIComponent(value);
}

function subPath(subscriptionId: string): string {
  return `/subscriptions/${seg(subscriptionId)}`;
}

function sitePath(params: SiteParams): string {
  return `${subPath(params.subscriptionId)}/resourceGroups/${seg(params.resourceGroupName)}/providers/Microsoft.Web/sites/${seg(params.name)}`;
}

function slotPath(params: SlotParams): string {
  return `${sitePath(params)}/slots/${seg(params.slot)}`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
