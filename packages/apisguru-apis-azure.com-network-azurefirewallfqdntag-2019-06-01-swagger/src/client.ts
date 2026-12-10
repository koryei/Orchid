/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-azurefirewallfqdntag-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The Azure Firewall FQDN Tag collection path. */
export const AZURE_FIREWALL_FQDN_TAGS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: AZURE_FIREWALL_FQDN_TAGS_PATH, operationId: "AzureFirewallFqdnTags_ListAll" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure Firewall FQDN Tag properties. */
export interface AzureFirewallFqdnTagPropertiesFormat {
  readonly fqdnTagName?: string;
  readonly provisioningState?: string;
}

/** Azure Firewall FQDN Tag resource. */
export interface AzureFirewallFqdnTag {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: AzureFirewallFqdnTagPropertiesFormat;
}

/** Response for the ListAzureFirewallFqdnTags API service call. */
export interface AzureFirewallFqdnTagListResult {
  readonly value?: readonly AzureFirewallFqdnTag[];
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listAll}. */
export interface ListAllParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to `2019-06-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-06-01`). */
  apiVersion?: string;
  /** Static bearer token sent as `Authorization`. */
  authToken?: string;
  /** Async bearer token provider (Azure AD), resolved before every attempt. */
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[/\\]/.test(value) || value.includes("..") || /%2e/i.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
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
 * Typed client for the Azure Firewall FQDN Tags API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * const tags = await client.listAll({ subscriptionId: "0000-1111" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly authToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authToken = options.authToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand path parameters and attach the query string, enforcing same-origin URLs. */
  buildUrl(pathTemplate: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const origin = new URL(this.baseUrl).origin;
    const basePath = new URL(this.baseUrl).pathname.replace(/\/+$/, "");
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = pathParams[key];
      if (raw === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(raw);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${origin}${basePath}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags`
   * — gets all the Azure Firewall FQDN Tags in a subscription.
   */
  async listAll(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<AzureFirewallFqdnTagListResult> {
    const url = this.buildUrl(
      AZURE_FIREWALL_FQDN_TAGS_PATH,
      { subscriptionId: params.subscriptionId },
      { "api-version": params.apiVersion ?? this.apiVersion }
    );
    return this.send<AzureFirewallFqdnTagListResult>("GET", url, options);
  }

  /** Follow `nextLink` across pages using the `x-ms-pageable` contract. */
  async listAllPaged(
    params: ListAllParams,
    options: RequestOptions = {}
  ): Promise<readonly AzureFirewallFqdnTag[]> {
    const collected: AzureFirewallFqdnTag[] = [];
    let page = await this.listAll(params, options);
    for (const item of page.value ?? []) {
      collected.push(item);
    }
    let guard = 0;
    while (page.nextLink && guard < 100) {
      guard += 1;
      const next = new URL(page.nextLink);
      if (next.origin !== new URL(this.baseUrl).origin) {
        throw new Error("URL origin mismatch (SSRF blocked)");
      }
      page = await this.send<AzureFirewallFqdnTagListResult>("GET", next, options);
      for (const item of page.value ?? []) {
        collected.push(item);
      }
    }
    return collected;
  }

  private async send<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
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
        const token = this.getAccessToken ? await this.getAccessToken() : this.authToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(token));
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
