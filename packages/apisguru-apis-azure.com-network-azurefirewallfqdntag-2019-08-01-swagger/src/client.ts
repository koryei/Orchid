/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-azurefirewallfqdntag-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** The OpenAPI path template of the Azure Firewall FQDN Tags collection. */
export const AZURE_FIREWALL_FQDN_TAGS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: AZURE_FIREWALL_FQDN_TAGS_PATH,
    operationId: "AzureFirewallFqdnTags_ListAll",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Provisioning state of an Azure Firewall FQDN Tag.
 *
 * The service models this as an open string enum, so future values are possible
 * and consumers should tolerate unknown strings at runtime.
 */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Azure Firewall FQDN Tag Properties. */
export interface AzureFirewallFqdnTagPropertiesFormat {
  /** The name of this FQDN Tag. */
  readonly fqdnTagName?: string;
  /** The current provisioning state. */
  readonly provisioningState?: ProvisioningState | string;
}

/** Azure Firewall FQDN Tag Resource. */
export interface AzureFirewallFqdnTag {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type. */
  readonly type?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource tags. */
  readonly tags?: Record<string, string>;
  /** A unique read-only string that changes whenever the resource is updated. */
  readonly etag?: string;
  /** Properties of the FQDN tag. */
  readonly properties?: AzureFirewallFqdnTagPropertiesFormat;
}

/** Response for the ListAzureFirewallFqdnTags API service call. */
export interface AzureFirewallFqdnTagListResult {
  /** List of Azure Firewall FQDN Tags. */
  readonly value?: readonly AzureFirewallFqdnTag[];
  /** URL to get the next set of results. */
  readonly nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listAzureFirewallFqdnTags}. */
export interface ListFqdnTagsParams {
  /** Subscription id; falls back to the client-level subscription id. */
  subscriptionId?: string;
  /** Client API version; falls back to the client-level api version. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.listAllAzureFirewallFqdnTagsPaged}. */
export interface ListFqdnTagsPagedParams extends ListFqdnTagsParams {
  /** Safety cap on followed `nextLink` pages (default 100). */
  maxPages?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value (default `2019-08-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Substitute `{name}` placeholders of an OpenAPI path template with
 * percent-encoded parameter values.
 */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const tags = await client.listAzureFirewallFqdnTags();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewallFqdnTags`
   * — gets all the Azure Firewall FQDN Tags in a subscription.
   */
  async listAzureFirewallFqdnTags(
    params: ListFqdnTagsParams = {},
    options: RequestOptions = {}
  ): Promise<AzureFirewallFqdnTagListResult> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId === "") {
      throw new Error("subscriptionId is required");
    }
    const path = expandPath(AZURE_FIREWALL_FQDN_TAGS_PATH, { subscriptionId });
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });
    return this.send<AzureFirewallFqdnTagListResult>(url, "GET", options);
  }

  /**
   * Follows the `nextLink` pagination of the FQDN Tags collection and returns
   * every tag across all pages.
   */
  async listAllAzureFirewallFqdnTagsPaged(
    params: ListFqdnTagsPagedParams = {},
    options: RequestOptions = {}
  ): Promise<readonly AzureFirewallFqdnTag[]> {
    const maxPages = params.maxPages ?? 100;
    const collected: AzureFirewallFqdnTag[] = [];
    let page = await this.listAzureFirewallFqdnTags(params, options);
    let pages = 1;
    for (const tag of page.value ?? []) {
      collected.push(tag);
    }
    while (page.nextLink !== undefined && page.nextLink !== "") {
      if (pages >= maxPages) {
        throw new Error(`Exceeded maxPages (${maxPages}) while following nextLink`);
      }
      const nextUrl = this.resolveUrl(page.nextLink);
      page = await this.send<AzureFirewallFqdnTagListResult>(nextUrl, "GET", options);
      pages += 1;
      for (const tag of page.value ?? []) {
        collected.push(tag);
      }
    }
    return collected;
  }

  private resolveUrl(nextLink: string): URL {
    const url = new URL(nextLink, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(this.baseUrl).origin;
    if (url.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async send<T>(url: URL, method: string, options: RequestOptions): Promise<T> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
