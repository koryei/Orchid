/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-azurefirewallfqdntag-2018-11-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags",
    operationId: "AzureFirewallFqdnTags_ListAll",
  },
];

/** Azure resource envelope shared by every Network resource. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of an Azure Firewall FQDN Tag resource. */
export interface AzureFirewallFqdnTagPropertiesFormat {
  readonly fqdnTagName?: string;
  readonly provisioningState?: string;
}

/** Azure Firewall FQDN Tag Resource. */
export interface AzureFirewallFqdnTag extends ResourceIdentity {
  readonly etag?: string;
  readonly properties?: AzureFirewallFqdnTagPropertiesFormat;
}

/** Response for the ListAzureFirewallFqdnTags API service call. */
export interface AzureFirewallFqdnTagListResult {
  readonly nextLink?: string;
  readonly value?: readonly AzureFirewallFqdnTag[];
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by {@link OrchidClient.listAll}. */
export interface ListAllParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to the version of the OpenAPI document. */
  apiVersion?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token (or full `Authorization` value) sent with every request. */
  accessToken?: string;
  /** Async credential provider evaluated before every request. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** Operation path template of `AzureFirewallFqdnTags_ListAll`. */
export const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject CRLF sequences so header values cannot be injected. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal sequences and percent-encode a path parameter. */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Firewall FQDN Tag API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const tags = await client.listAll({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the operation path template for a subscription. */
  listAllPath(subscriptionId: string): string {
    return LIST_ALL_PATH.replace("{subscriptionId}", sanitizePathParam(subscriptionId));
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags`. */
  async listAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallFqdnTagListResult> {
    return this.request<AzureFirewallFqdnTagListResult>(
      "GET",
      this.listAllPath(params.subscriptionId),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      options
    );
  }

  /** Follow `nextLink` until every Azure Firewall FQDN Tag has been yielded. */
  async *listAllPaged(
    params: ListAllParams,
    options: RequestOptions = {}
  ): AsyncGenerator<AzureFirewallFqdnTag, void, undefined> {
    let page: AzureFirewallFqdnTagListResult = await this.listAll(params, options);
    for (;;) {
      for (const tag of page.value ?? []) {
        yield tag;
      }
      const nextLink: string | undefined = page.nextLink;
      if (!nextLink) {
        return;
      }
      const nextUrl = new URL(nextLink, this.baseUrl);
      if (nextUrl.origin !== new URL(this.baseUrl).origin) {
        throw new Error("URL origin mismatch (SSRF blocked)");
      }
      const query: Record<string, QueryValue> = {};
      nextUrl.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      page = await this.request<AzureFirewallFqdnTagListResult>(
        "GET",
        nextUrl.pathname,
        query,
        options
      );
    }
  }

  private async authHeader(): Promise<string | undefined> {
    const resolved = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
    if (!resolved) {
      return undefined;
    }
    return resolved.startsWith("Bearer ") ? resolved : `Bearer ${resolved}`;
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
        const auth = await this.authHeader();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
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
}

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
