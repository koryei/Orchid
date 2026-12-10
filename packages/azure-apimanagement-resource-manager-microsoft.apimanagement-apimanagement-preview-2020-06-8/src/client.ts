/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * ProductsByTag resource manager API (api-version 2020-06-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string;
  apiVersion?: string;
}

export interface ProductListByTagsParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  filter?: string;
  top?: number;
  skip?: number;
  includeNotTaggedProducts?: boolean;
  apiVersion?: string;
}

export interface ErrorBody {
  code?: string;
  message?: string;
  details?: ReadonlyArray<{ code?: string; message?: string; target?: string }>;
}

export interface TagResourceContractProperties {
  id?: string;
  name?: string;
  description?: string;
  subscriptionRequired?: boolean;
  approvalRequired?: boolean;
  state?: string;
}

export interface TagResourceCollectionItem {
  id?: string;
  tag?: { id?: string; name?: string };
  api?: { id?: string; name?: string; path?: string; protocols?: readonly string[] };
  operation?: { id?: string; name?: string; method?: string; urlTemplate?: string };
  product?: TagResourceContractProperties;
}

export interface TagResourceCollection {
  value?: readonly TagResourceCollectionItem[];
  nextLink?: string;
  count?: number;
}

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

export const DEFAULT_API_VERSION = "2020-06-01-preview";

export const AZURE_MANAGEMENT_BASE_URL = "https://management.azure.com";

export const PRODUCTS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/productsByTags";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: PRODUCTS_BY_TAGS_PATH, operationId: "Product_ListByTags" },
];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[.#?/\\%\s]/.test(value)) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? AZURE_MANAGEMENT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async send<T>(
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, expandPath(template, pathParams), query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 408 ||
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        const body = parsed as ErrorBody | string | undefined;
        const detail = typeof body === "string" ? body : body?.message ?? `HTTP ${response.status}`;
        throw new ApiError(detail, response.status, parsed);
      } catch (error) {
        lastError = error;
        const nonRetryable =
          error instanceof ApiError &&
          error.status < 500 &&
          error.status !== 429 &&
          error.status !== 408;
        if (nonRetryable || (error instanceof Error && error.message.startsWith("Invalid CRLF"))) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists a collection of products associated with tags (GET productsByTags). */
  async productListByTags(params: ProductListByTagsParams): Promise<TagResourceCollection> {
    const query: Record<string, string | undefined> = {
      "$filter": params.filter,
      "$top": params.top === undefined ? undefined : String(params.top),
      "$skip": params.skip === undefined ? undefined : String(params.skip),
      includeNotTaggedProducts:
        params.includeNotTaggedProducts === undefined
          ? undefined
          : String(params.includeNotTaggedProducts),
      "api-version": params.apiVersion ?? this.apiVersion,
    };
    return this.send<TagResourceCollection>(
      PRODUCTS_BY_TAGS_PATH,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      query
    );
  }

  /** Follows an Azure nextLink while keeping the configured retry/timeout policy. */
  async productListByTagsNextPage(nextLink: string): Promise<TagResourceCollection> {
    const link = new URL(nextLink);
    if (!link.protocol.startsWith("http")) {
      throw new Error("Unsupported nextLink protocol");
    }
    const query: Record<string, string | undefined> = {};
    for (const [key, value] of link.searchParams) {
      query[key] = value;
    }
    return this.send<TagResourceCollection>(link.pathname, {}, query);
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
