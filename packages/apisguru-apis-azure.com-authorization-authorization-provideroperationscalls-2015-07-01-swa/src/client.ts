/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Provider
 * Operations API (2015-07-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-azure.com-authorization-authorization-provideroperationscalls-2015-07-01-swa.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single provider operation (an RBAC action) reported by Azure. */
export interface ProviderOperation {
  /** The operation description. */
  description?: string;
  /** The operation display name. */
  displayName?: string;
  /** The operation name, e.g. `Microsoft.Authorization/roleAssignments/read`. */
  name?: string;
  /** The operation origin. */
  origin?: string;
  /** The operation properties. */
  properties?: Record<string, unknown>;
}

/** A resource type exposed by a resource provider. */
export interface ResourceType {
  /** The resource type display name. */
  displayName?: string;
  /** The resource type name. */
  name?: string;
  /** The resource type operations. */
  operations?: ProviderOperation[];
}

/** Provider operations metadata for one resource provider. */
export interface ProviderOperationsMetadata {
  /** The provider display name. */
  displayName?: string;
  /** The provider id. */
  id?: string;
  /** The provider name. */
  name?: string;
  /** The provider operations. */
  operations?: ProviderOperation[];
  /** The provider resource types. */
  resourceTypes?: ResourceType[];
  /** The provider type. */
  type?: string;
}

/** Paged list of provider operations metadata. */
export interface ProviderOperationsMetadataListResult {
  /** The URL to use for getting the next set of results. */
  nextLink?: string;
  /** The list of providers. */
  value?: ProviderOperationsMetadata[];
}

/** Query options shared by the provider operations metadata operations. */
export interface ProviderOperationsQuery {
  /** The API version to use for this operation, e.g. `2015-07-01`. */
  apiVersion?: string;
  /** Specifies whether to expand the values, defaults to `resourceTypes`. */
  expand?: string;
}

/** Configuration for {@link AuthorizationProviderOperationsClient}. */
export interface AuthorizationProviderOperationsClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static Azure AD access token. Prefer {@link AuthorizationProviderOperationsClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AuthorizationApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AuthorizationApiError";
    this.status = status;
    this.body = body;
  }
}

/** The API version pinned by the 2015-07-01 OpenAPI document. */
export const API_VERSION = "2015-07-01";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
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
      if (value !== undefined) {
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
  if (err instanceof AuthorizationApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure Authorization Provider Operations API. */
export class AuthorizationProviderOperationsClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AuthorizationProviderOperationsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AuthorizationApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new AuthorizationApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- provider operations metadata ---------------------------------------

  /**
   * `GET /providers/Microsoft.Authorization/providerOperations` -
   * Gets provider operations metadata for all resource providers.
   */
  listProviderOperationsMetadata(
    query: ProviderOperationsQuery = {}
  ): Promise<ProviderOperationsMetadataListResult> {
    return this.request<ProviderOperationsMetadataListResult>(
      "GET",
      "/providers/Microsoft.Authorization/providerOperations",
      { query: { "api-version": query.apiVersion ?? API_VERSION, $expand: query.expand } }
    );
  }

  /**
   * `GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}` -
   * Gets provider operations metadata for the specified resource provider.
   */
  getProviderOperationsMetadata(
    resourceProviderNamespace: string,
    query: ProviderOperationsQuery = {}
  ): Promise<ProviderOperationsMetadata> {
    return this.request<ProviderOperationsMetadata>(
      "GET",
      "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
      {
        pathParams: { resourceProviderNamespace },
        query: { "api-version": query.apiVersion ?? API_VERSION, $expand: query.expand },
      }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations",
    operationId: "listProviderOperationsMetadata",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
    operationId: "getProviderOperationsMetadata",
  },
];
