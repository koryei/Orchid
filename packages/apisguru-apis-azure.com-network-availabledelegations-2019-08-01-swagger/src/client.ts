/**
 * Zero-dependency TypeScript SDK for the Azure Network available delegations
 * API (`apisguru-apis-azure.com-network-availabledelegations-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** `AvailableDelegations_List` path template. */
export const AVAILABLE_DELEGATIONS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations";

/** `AvailableResourceGroupDelegations_List` path template. */
export const RESOURCE_GROUP_DELEGATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: AVAILABLE_DELEGATIONS_PATH, operationId: "AvailableDelegations_List" },
  { method: "GET", path: RESOURCE_GROUP_DELEGATIONS_PATH, operationId: "AvailableResourceGroupDelegations_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A possible subnet delegation advertised by Azure. */
export interface AvailableDelegation {
  readonly actions?: readonly string[];
  readonly id?: string;
  readonly name?: string;
  readonly serviceName?: string;
  readonly type?: string;
}

/** Paged result envelope returned by both operations. */
export interface AvailableDelegationsResult {
  readonly nextLink?: string;
  readonly value?: readonly AvailableDelegation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token (Azure Active Directory) sent as `Authorization`. */
  accessToken?: string;
  /** Default `api-version` query value (default `2019-08-01`). */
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

/** Parameters for `AvailableDelegations_List`. */
export interface ListAvailableDelegationsParams {
  /** The subscription credentials which uniquely identify the subscription. */
  subscriptionId: string;
  /** The location of the subnet. */
  location: string;
  /** Client API version, defaults to the client's api-version. */
  apiVersion?: string;
}

/** Parameters for `AvailableResourceGroupDelegations_List`. */
export interface ListResourceGroupDelegationsParams extends ListAvailableDelegationsParams {
  /** The name of the resource group. */
  resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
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

function requireNonEmpty(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure Network available delegations API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const page = await client.listAvailableDelegations({ subscriptionId, location });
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

  /** Expand an OpenAPI path template and attach query parameters. */
  buildUrl(path: string, pathParams: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) =>
      encodeURIComponent(requireNonEmpty(key, pathParams[key] ?? ""))
    );
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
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

  /**
   * `AvailableDelegations_List` — gets all of the available subnet delegations
   * for this subscription in this region.
   */
  async listAvailableDelegations(
    params: ListAvailableDelegationsParams,
    options: RequestOptions = {}
  ): Promise<AvailableDelegationsResult> {
    return this.request<AvailableDelegationsResult>(
      "GET",
      AVAILABLE_DELEGATIONS_PATH,
      {
        subscriptionId: requireNonEmpty("subscriptionId", params.subscriptionId),
        location: requireNonEmpty("location", params.location),
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `AvailableResourceGroupDelegations_List` — gets all of the available subnet
   * delegations for this resource group in this region.
   */
  async listResourceGroupDelegations(
    params: ListResourceGroupDelegationsParams,
    options: RequestOptions = {}
  ): Promise<AvailableDelegationsResult> {
    return this.request<AvailableDelegationsResult>(
      "GET",
      RESOURCE_GROUP_DELEGATIONS_PATH,
      {
        subscriptionId: requireNonEmpty("subscriptionId", params.subscriptionId),
        resourceGroupName: requireNonEmpty("resourceGroupName", params.resourceGroupName),
        location: requireNonEmpty("location", params.location),
      },
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
