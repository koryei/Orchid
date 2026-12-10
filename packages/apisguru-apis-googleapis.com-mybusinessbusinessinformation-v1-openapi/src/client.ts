/**
 * Zero-dependency TypeScript SDK for the Google My Business Business
 * Information API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-mybusinessbusinessinformation-v1-openapi.json`.
 */
import type {
  Attributes,
  BatchGetCategoriesResponse,
  GoogleQueryParams,
  ListAttributeMetadataResponse,
  ListCategoriesResponse,
  ListLocationsResponse,
  Location,
  SearchChainsResponse,
  SearchGoogleLocationsRequest,
  SearchGoogleLocationsResponse,
  Empty,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A query parameter value: scalars or a repeated list of scalars. */
export type QueryValue = string | number | boolean | undefined | readonly (string | number | boolean)[];

/** Query parameters accepted by an operation. */
export type QueryParams = GoogleQueryParams & Record<string, QueryValue>;

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MyBusinessClient}. */
export interface MyBusinessClientOptions {
  /** API root, defaults to `https://mybusinessbusinessinformation.googleapis.com`. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Static OAuth 2.0 bearer token. */
  accessToken?: string;
  /** Async bearer token supplier, invoked before every request. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class MyBusinessApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MyBusinessApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://mybusinessbusinessinformation.googleapis.com";

/** Rejects header values that could smuggle in a second header. */
function guardHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a path parameter segment by segment so that Google resource names
 * such as `locations/123/attributes` survive while traversal is blocked.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      if (segment.includes("\\") || segment.includes("%")) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal) and serialising
 * query parameters (arrays repeat the key, as in `style: form, explode: true`).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof MyBusinessApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the My Business Business Information API v1. */
export class MyBusinessClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly accessToken?: string;
  private readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: MyBusinessClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: QueryParams = { ...opts.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof MyBusinessApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, guardHeader(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, guardHeader(value));
      }
    }
    const bearer = this.accessToken ?? (this.getAccessToken ? await this.getAccessToken() : undefined);
    if (bearer) {
      headers.set("Authorization", guardHeader(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const abort = (): void => controller.abort();
    const timer = setTimeout(abort, this.timeoutMs);
    if (opts.signal) {
      if (opts.signal.aborted) {
        abort();
      } else {
        opts.signal.addEventListener("abort", abort, { once: true });
      }
    }
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new MyBusinessApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", abort);
    }
  }

  // ---- attributes ---------------------------------------------------------

  /** `GET /v1/attributes` - Lists attributes available for a category and country. */
  listAttributes(query: QueryParams = {}): Promise<ListAttributeMetadataResponse> {
    return this.request<ListAttributeMetadataResponse>("GET", "/v1/attributes", { query });
  }

  // ---- categories ---------------------------------------------------------

  /** `GET /v1/categories` - Lists business categories. */
  listCategories(query: QueryParams = {}): Promise<ListCategoriesResponse> {
    return this.request<ListCategoriesResponse>("GET", "/v1/categories", { query });
  }

  /** `GET /v1/categories:batchGet` - Batch-fetches categories by GConcept id. */
  batchGetCategories(query: QueryParams = {}): Promise<BatchGetCategoriesResponse> {
    return this.request<BatchGetCategoriesResponse>("GET", "/v1/categories:batchGet", { query });
  }

  // ---- chains -------------------------------------------------------------

  /** `GET /v1/chains:search` - Searches chains by name. */
  searchChains(query: QueryParams = {}): Promise<SearchChainsResponse> {
    return this.request<SearchChainsResponse>("GET", "/v1/chains:search", { query });
  }

  // ---- google locations ---------------------------------------------------

  /** `POST /v1/googleLocations:search` - Searches for matching Google locations. */
  searchGoogleLocations(
    body: SearchGoogleLocationsRequest,
    query: QueryParams = {}
  ): Promise<SearchGoogleLocationsResponse> {
    return this.request<SearchGoogleLocationsResponse>("POST", "/v1/googleLocations:search", { query, body });
  }

  // ---- locations ----------------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a location. */
  deleteLocation(name: string, query: QueryParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}` - Looks up all attributes set for a location. */
  getLocationAttributes(name: string, query: QueryParams = {}): Promise<Attributes> {
    return this.request<Attributes>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1/{name}` - Updates attributes for a location. */
  updateLocationAttributes(
    name: string,
    body: Attributes,
    query: QueryParams = {}
  ): Promise<Attributes> {
    return this.request<Attributes>("PATCH", "/v1/{name}", { pathParams: { name }, query, body });
  }

  /** `GET /v1/{name}:getGoogleUpdated` - Gets the Google-updated version of attributes. */
  getGoogleUpdatedAttributes(name: string, query: QueryParams = {}): Promise<Attributes> {
    return this.request<Attributes>("GET", "/v1/{name}:getGoogleUpdated", { pathParams: { name }, query });
  }

  // ---- account locations --------------------------------------------------

  /** `GET /v1/{parent}/locations` - Lists the locations of an account. */
  listAccountLocations(parent: string, query: QueryParams = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{parent}/locations", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/locations` - Creates a location owned by the user. */
  createAccountLocation(parent: string, body: Location, query: QueryParams = {}): Promise<Location> {
    return this.request<Location>("POST", "/v1/{parent}/locations", { pathParams: { parent }, query, body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/attributes", operationId: "mybusinessbusinessinformation.attributes.list" },
  { method: "GET", path: "/v1/categories", operationId: "mybusinessbusinessinformation.categories.list" },
  { method: "GET", path: "/v1/categories:batchGet", operationId: "mybusinessbusinessinformation.categories.batchGet" },
  { method: "GET", path: "/v1/chains:search", operationId: "mybusinessbusinessinformation.chains.search" },
  {
    method: "POST",
    path: "/v1/googleLocations:search",
    operationId: "mybusinessbusinessinformation.googleLocations.search",
  },
  { method: "DELETE", path: "/v1/{name}", operationId: "mybusinessbusinessinformation.locations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "mybusinessbusinessinformation.locations.getAttributes" },
  { method: "PATCH", path: "/v1/{name}", operationId: "mybusinessbusinessinformation.locations.updateAttributes" },
  {
    method: "GET",
    path: "/v1/{name}:getGoogleUpdated",
    operationId: "mybusinessbusinessinformation.locations.attributes.getGoogleUpdated",
  },
  {
    method: "GET",
    path: "/v1/{parent}/locations",
    operationId: "mybusinessbusinessinformation.accounts.locations.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/locations",
    operationId: "mybusinessbusinessinformation.accounts.locations.create",
  },
];
