/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP prefix API
 * (`apisguru-apis-azure.com-network-publicipprefix-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PREFIXES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const GROUP_PREFIXES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const SINGLE_PREFIX = `${GROUP_PREFIXES}/{publicIpPrefixName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PREFIXES, operationId: "PublicIPPrefixes_ListAll" },
  { method: "GET", path: GROUP_PREFIXES, operationId: "PublicIPPrefixes_List" },
  { method: "DELETE", path: SINGLE_PREFIX, operationId: "PublicIPPrefixes_Delete" },
  { method: "GET", path: SINGLE_PREFIX, operationId: "PublicIPPrefixes_Get" },
  { method: "PATCH", path: SINGLE_PREFIX, operationId: "PublicIPPrefixes_UpdateTags" },
  { method: "PUT", path: SINGLE_PREFIX, operationId: "PublicIPPrefixes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form string map used for Azure resource tags. */
export type Tags = Record<string, string>;

/** Common Azure resource envelope fields. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
}

/** An IP tag associated with a public IP prefix. */
export interface IpTag {
  readonly ipTagType?: string;
  readonly tag?: string;
}

/** Reference to another subresource (for example a load balancer frontend). */
export interface SubResource {
  readonly id?: string;
}

/** Reference to a public IP address. */
export interface ReferencedPublicIpAddress {
  readonly id?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIPPrefixSku {
  readonly name?: string;
}

/** Provisioning states reported by Azure. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** IP address version of a public IP prefix. */
export type IPVersion = "IPv4" | "IPv6";

/** Public IP prefix properties. */
export interface PublicIPPrefixPropertiesFormat {
  readonly ipPrefix?: string;
  readonly ipTags?: readonly IpTag[];
  readonly loadBalancerFrontendIpConfiguration?: SubResource;
  readonly prefixLength?: number;
  readonly provisioningState?: ProvisioningState;
  readonly publicIPAddressVersion?: IPVersion;
  readonly publicIPAddresses?: readonly ReferencedPublicIpAddress[];
  readonly resourceGuid?: string;
}

/** Public IP prefix resource. */
export interface PublicIPPrefix extends ResourceBase {
  readonly etag?: string;
  readonly properties?: PublicIPPrefixPropertiesFormat;
  readonly sku?: PublicIPPrefixSku;
  readonly zones?: readonly string[];
}

/** Response for the list public IP prefixes operations. */
export interface PublicIPPrefixListResult {
  readonly nextLink?: string;
  readonly value?: readonly PublicIPPrefix[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Tags;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization` on every request. */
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
  /** Overrides the client-level `api-version` for this call. */
  apiVersion?: string;
}

/** Path parameters shared by the resource-group scoped operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters shared by the single-prefix operations. */
export interface PrefixParams extends ResourceGroupParams {
  publicIpPrefixName: string;
}

/** Optional query parameters of the single-prefix GET operation. */
export interface GetPrefixQuery {
  expand?: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Encode one required path segment, rejecting missing or empty values. */
export function pathSegment(name: string, value: string | undefined): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Substitute `{name}` placeholders with encoded path values. */
export function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => pathSegment(name, params[name]));
}

/**
 * Typed client for the Azure Network public IP prefix management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const prefixes = await client.listAll("subscription-id");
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes`. */
  async listAll(subscriptionId: string, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    const path = fillPath(SUBSCRIPTION_PREFIXES, { subscriptionId });
    return this.request<PublicIPPrefixListResult>("GET", path, this.versionQuery(options), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes`. */
  async list(params: ResourceGroupParams, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    const path = fillPath(GROUP_PREFIXES, { ...params });
    return this.request<PublicIPPrefixListResult>("GET", path, this.versionQuery(options), undefined, options);
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` (long running operation). */
  async delete(params: PrefixParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(SINGLE_PREFIX, { ...params });
    await this.request<void>("DELETE", path, this.versionQuery(options), undefined, options);
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}`. */
  async get(
    params: PrefixParams,
    query: GetPrefixQuery = {},
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    const path = fillPath(SINGLE_PREFIX, { ...params });
    return this.request<PublicIPPrefix>(
      "GET",
      path,
      { ...this.versionQuery(options), $expand: query.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` — updates tags only. */
  async updateTags(params: PrefixParams, body: TagsObject, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    const path = fillPath(SINGLE_PREFIX, { ...params });
    return this.request<PublicIPPrefix>("PATCH", path, this.versionQuery(options), body, options);
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` — creates or updates a prefix. */
  async createOrUpdate(
    params: PrefixParams,
    body: PublicIPPrefix,
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    const path = fillPath(SINGLE_PREFIX, { ...params });
    return this.request<PublicIPPrefix>("PUT", path, this.versionQuery(options), body, options);
  }

  private versionQuery(options: RequestOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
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
