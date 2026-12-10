/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * Public IP Prefix service (`2019-06-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PREFIXES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const RESOURCE_GROUP_PREFIXES = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes`;
const PREFIX_BY_NAME = `${RESOURCE_GROUP_PREFIXES}/{publicIpPrefixName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_PREFIXES, operationId: "PublicIPPrefixes_ListAll" },
  { method: "GET", path: RESOURCE_GROUP_PREFIXES, operationId: "PublicIPPrefixes_List" },
  { method: "DELETE", path: PREFIX_BY_NAME, operationId: "PublicIPPrefixes_Delete" },
  { method: "GET", path: PREFIX_BY_NAME, operationId: "PublicIPPrefixes_Get" },
  { method: "PATCH", path: PREFIX_BY_NAME, operationId: "PublicIPPrefixes_UpdateTags" },
  { method: "PUT", path: PREFIX_BY_NAME, operationId: "PublicIPPrefixes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface AzureResource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** An IP tag attached to a public IP address or prefix. */
export interface IpTag {
  ipTagType?: string;
  tag?: string;
}

/** Reference to a public IP address. */
export interface ReferencedPublicIpAddress {
  id?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Public IP prefix properties. */
export interface PublicIpPrefixPropertiesFormat {
  ipPrefix?: string;
  ipTags?: IpTag[];
  loadBalancerFrontendIpConfiguration?: SubResource;
  prefixLength?: number;
  provisioningState?: string;
  publicIPAddressVersion?: "IPv4" | "IPv6";
  publicIPAddresses?: ReferencedPublicIpAddress[];
  resourceGuid?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIpPrefixSku {
  name?: "Standard";
}

/** Public IP prefix resource. */
export interface PublicIpPrefix extends AzureResource {
  etag?: string;
  properties?: PublicIpPrefixPropertiesFormat;
  sku?: PublicIpPrefixSku;
  zones?: string[];
}

/** Response for the list public IP prefixes operations. */
export interface PublicIpPrefixListResult {
  nextLink?: string;
  value?: PublicIpPrefix[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Subscription-scoped parameters shared by every operation. */
export interface SubscriptionScope {
  subscriptionId: string;
  apiVersion?: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Parameters identifying a single public IP prefix. */
export interface PrefixScope extends ResourceGroupScope {
  publicIpPrefixName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-06-01`). */
  apiVersion?: string;
  /** Optional Azure AD bearer token sent as `Authorization`. */
  bearerToken?: string;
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

/** Reject a header value containing CR/LF (header injection). */
export function assertHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject a path parameter that could escape its URI segment. */
export function assertPathSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[/\\\u0000\r\n]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return value;
}

/** Expand `{name}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertPathSegment(value, key));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function lenientJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Typed client for the Azure Network Management API Public IP Prefix service.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const prefixes = await client.listAllPublicIpPrefixes({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes` */
  async listAllPublicIpPrefixes(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<PublicIpPrefixListResult> {
    const path = expandPath(SUBSCRIPTION_PREFIXES, { subscriptionId: scope.subscriptionId });
    return this.send<PublicIpPrefixListResult>("GET", path, this.query(scope.apiVersion), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes` */
  async listPublicIpPrefixes(
    scope: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<PublicIpPrefixListResult> {
    const path = expandPath(RESOURCE_GROUP_PREFIXES, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
    });
    return this.send<PublicIpPrefixListResult>("GET", path, this.query(scope.apiVersion), undefined, options);
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}` */
  async getPublicIpPrefix(
    scope: PrefixScope & { expand?: string },
    options: RequestOptions = {}
  ): Promise<PublicIpPrefix> {
    const path = this.prefixPath(scope);
    const query = this.query(scope.apiVersion);
    query["$expand"] = scope.expand;
    return this.send<PublicIpPrefix>("GET", path, query, undefined, options);
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` */
  async createOrUpdatePublicIpPrefix(
    scope: PrefixScope & { body: PublicIpPrefix },
    options: RequestOptions = {}
  ): Promise<PublicIpPrefix> {
    const path = this.prefixPath(scope);
    return this.send<PublicIpPrefix>("PUT", path, this.query(scope.apiVersion), scope.body, options);
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` */
  async updatePublicIpPrefixTags(
    scope: PrefixScope & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<PublicIpPrefix> {
    const path = this.prefixPath(scope);
    return this.send<PublicIpPrefix>("PATCH", path, this.query(scope.apiVersion), scope.body, options);
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` */
  async deletePublicIpPrefix(scope: PrefixScope, options: RequestOptions = {}): Promise<void> {
    const path = this.prefixPath(scope);
    await this.send<undefined>("DELETE", path, this.query(scope.apiVersion), undefined, options);
  }

  private prefixPath(scope: PrefixScope): string {
    return expandPath(PREFIX_BY_NAME, {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      publicIpPrefixName: scope.publicIpPrefixName,
    });
  }

  private query(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertHeaderValue(value));
        }
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(this.bearerToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          lenientJson(text)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
        attempt += 1;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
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
