/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * `ApiManagementClient` (2022-04-01-preview) OpenAPI document
 * `azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-9`.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The single path template defined by the OpenAPI document. */
const APIS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: APIS_BY_TAGS_PATH, operationId: "Api_ListByTags" },
];

/** OpenAPI version consumed by the `api-version` query parameter. */
export const API_VERSION = "2022-04-01-preview";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A tag associated with an API, as returned by `Api_ListByTags`. */
export interface ApiTagResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly serviceUrl?: string;
  readonly path?: string;
  readonly isCurrent?: boolean;
  readonly tags?: readonly string[];
}

/** Pageable collection envelope returned by `Api_ListByTags`. */
export interface TagResourceCollection {
  readonly value?: readonly ApiTagResource[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listApisByTags}. */
export interface ListApisByTagsParams {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group containing the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
  /** OData `$filter` expression. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** Include APIs that are not tagged. */
  includeNotTaggedApis?: boolean;
  /** Overrides {@link API_VERSION}. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, field: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${field}`);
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
 * Typed client for the Azure API Management `ApiManagementClient`.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listApisByTags({
 *   subscriptionId: "sub",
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Resolve the `apisByTags` path template for the given resource identifiers. */
  apisByTagsPath(params: Pick<ListApisByTagsParams, "subscriptionId" | "resourceGroupName" | "serviceName">): string {
    return APIS_BY_TAGS_PATH.replace("{subscriptionId}", encodeSegment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", encodeSegment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", encodeSegment(params.serviceName, "serviceName"));
  }

  /** `GET .../apisByTags` (`Api_ListByTags`) — lists APIs associated with tags. */
  async listApisByTags(
    params: ListApisByTagsParams,
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>("GET", this.apisByTagsPath(params), {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      includeNotTaggedApis: params.includeNotTaggedApis,
      "api-version": params.apiVersion ?? API_VERSION,
    }, options);
  }

  /** Follow `nextLink` until the collection is exhausted. */
  async listAllApisByTags(
    params: ListApisByTagsParams,
    options: RequestOptions = {}
  ): Promise<readonly ApiTagResource[]> {
    const collected: ApiTagResource[] = [];
    let page = await this.listApisByTags(params, options);
    collected.push(...(page.value ?? []));
    let guard = 0;
    while (page.nextLink && guard < 1_000) {
      guard += 1;
      const next = page.nextLink;
      page = await this.request<TagResourceCollection>("GET", next, {}, options, true);
      collected.push(...(page.value ?? []));
    }
    return collected;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    absolutePath = false
  ): Promise<T> {
    const url = absolutePath ? this.resolveAbsolute(path) : this.buildUrl(path, query);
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
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

  private resolveAbsolute(nextLink: string): URL {
    const url = new URL(nextLink, this.baseUrl);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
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
