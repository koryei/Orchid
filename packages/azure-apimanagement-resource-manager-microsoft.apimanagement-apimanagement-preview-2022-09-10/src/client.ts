/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * management API (`2022-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-10.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Options for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static bearer token (Azure AD `user_impersonation` scope). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Azure subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** API version query value, defaults to `2022-09-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-call transport options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Parameters for `Api_ListByTags`. */
export interface ListApisByTagsParams {
  /** Azure subscription id (falls back to the client default). */
  subscriptionId?: string;
  /** Resource group containing the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
  /** OData filter, e.g. `name eq 'echo-api'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** Include not tagged APIs. */
  includeNotTaggedApis?: boolean;
}

/** One tagged API resource as returned by `Api_ListByTags`. */
export interface TagResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Paged collection of {@link TagResourceContract} entries. */
export interface TagResourceCollection {
  readonly value?: readonly TagResourceContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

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
 * Resolves a templated path against a base URL, rejecting inputs that could
 * escape the configured origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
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
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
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
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure API Management resource management API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly subscriptionId?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: FetchLike;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.attempt<T>(method, url, options);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private async attempt<T>(method: string, url: string, options: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    headers.set("Accept", "application/json");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  /**
   * `GET .../apisByTags` - Lists a collection of apis associated with tags.
   */
  async listApisByTags(
    params: ListApisByTagsParams,
    options: RequestOptions = {}
  ): Promise<TagResourceCollection> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return this.request<TagResourceCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags",
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        includeNotTaggedApis: params.includeNotTaggedApis,
        "api-version": this.apiVersion,
      },
      options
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags",
    operationId: "Api_ListByTags",
  },
];

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ApiManagementClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
