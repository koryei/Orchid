/**
 * Zero-dependency TypeScript SDK for the Azure Network available delegations
 * API (`apisguru-apis-azure.com-network-availabledelegations-2018-12-01-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    operationId: "AvailableDelegations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    operationId: "AvailableResourceGroupDelegations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One possible subnet delegation offered by Azure in a region. */
export interface AvailableDelegation {
  /** A unique identifier of the AvailableDelegation resource. */
  id?: string;
  /** The name of the AvailableDelegation resource. */
  name?: string;
  /** Resource type. */
  type?: string;
  /** The name of the service and resource. */
  serviceName?: string;
  /** Describes the actions permitted to the service upon delegation. */
  actions?: string[];
}

/** A page of available delegations. */
export interface AvailableDelegationsResult {
  /** The delegations returned by this page. */
  value?: AvailableDelegation[];
  /** The URL to get the next set of results. */
  nextLink?: string;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-12-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `availableDelegationsList`. */
export interface ListAvailableDelegationsParams {
  subscriptionId?: string;
  location: string;
}

/** Options accepted by `availableResourceGroupDelegationsList`. */
export interface ListAvailableResourceGroupDelegationsParams {
  subscriptionId?: string;
  resourceGroupName: string;
  location: string;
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
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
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
 * Typed client for the Azure Network available delegations API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000" });
 * const page = await client.availableDelegationsList({ location: "westus" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    this.applyQuery(url, query);
    return url;
  }

  private applyQuery(url: URL, query?: Record<string, QueryValue>): void {
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations`
   *
   * Gets all of the available subnet delegations for this subscription in this region.
   */
  async availableDelegationsList(
    params: ListAvailableDelegationsParams,
    options: RequestOptions = {}
  ): Promise<AvailableDelegationsResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<AvailableDelegationsResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/locations/${encodeSegment(
        params.location
      )}/availableDelegations`,
      {},
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations`
   *
   * Gets all of the available subnet delegations for this resource group in this region.
   */
  async availableResourceGroupDelegationsList(
    params: ListAvailableResourceGroupDelegationsParams,
    options: RequestOptions = {}
  ): Promise<AvailableDelegationsResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<AvailableDelegationsResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        params.resourceGroupName
      )}/providers/Microsoft.Network/locations/${encodeSegment(params.location)}/availableDelegations`,
      {},
      undefined,
      options
    );
  }

  /**
   * Follows `nextLink` pages of `availableDelegationsList` until exhausted.
   *
   * `nextLink` values are re-validated against the configured origin so a
   * hostile upstream response cannot redirect the SDK to another host.
   */
  async availableDelegationsListAll(
    params: ListAvailableDelegationsParams,
    options: RequestOptions = {}
  ): Promise<AvailableDelegation[]> {
    return this.collectPages(await this.availableDelegationsList(params, options), options);
  }

  /**
   * Follows `nextLink` pages of `availableResourceGroupDelegationsList` until exhausted.
   */
  async availableResourceGroupDelegationsListAll(
    params: ListAvailableResourceGroupDelegationsParams,
    options: RequestOptions = {}
  ): Promise<AvailableDelegation[]> {
    return this.collectPages(await this.availableResourceGroupDelegationsList(params, options), options);
  }

  private async collectPages(
    first: AvailableDelegationsResult,
    options: RequestOptions
  ): Promise<AvailableDelegation[]> {
    const collected: AvailableDelegation[] = [...(first.value ?? [])];
    let next: string | undefined = first.nextLink;
    let guard = 0;
    while (next && guard < 1000) {
      guard += 1;
      const url = this.validateNextLink(next);
      const page = await this.request<AvailableDelegationsResult>("GET", url, {}, undefined, options);
      collected.push(...(page.value ?? []));
      next = page.nextLink;
    }
    return collected;
  }

  private validateNextLink(nextLink: string): URL {
    const base = new URL(this.baseUrl.replace(/\/+$/, ""));
    const url = new URL(nextLink, base);
    if (url.origin !== base.origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string | URL,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url =
      path instanceof URL
        ? (() => {
            const copy = new URL(path.toString());
            this.applyQuery(copy, query);
            return copy;
          })()
        : this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const label = url.pathname;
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
