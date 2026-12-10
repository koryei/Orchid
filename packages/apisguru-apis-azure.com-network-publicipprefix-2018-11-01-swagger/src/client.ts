/**
 * Zero-dependency TypeScript SDK for the Azure Network management API
 * (`apisguru-apis-azure.com-network-publicipprefix-2018-11-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes",
    operationId: "PublicIPPrefixes_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes",
    operationId: "PublicIPPrefixes_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
    operationId: "PublicIPPrefixes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
    operationId: "PublicIPPrefixes_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
    operationId: "PublicIPPrefixes_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
    operationId: "PublicIPPrefixes_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The public IP address version, either IPv4 or IPv6. */
export type IPVersion = "IPv4" | "IPv6";

/** Name of a public IP prefix SKU. */
export type PublicIPPrefixSkuName = "Standard";

/** Resource tags. */
export type TagsObject = Record<string, string>;

/** Contains the IpTag associated with the object. */
export interface IpTag {
  readonly ipTagType?: string;
  readonly tag?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** The PublicIPAddress Reference. */
export interface ReferencedPublicIpAddress {
  readonly id?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIPPrefixSku {
  readonly name?: PublicIPPrefixSkuName;
}

/** Public IP prefix properties. */
export interface PublicIPPrefixPropertiesFormat {
  readonly ipPrefix?: string;
  readonly ipTags?: readonly IpTag[];
  readonly loadBalancerFrontendIpConfiguration?: SubResource;
  readonly prefixLength?: number;
  readonly provisioningState?: string;
  readonly publicIPAddressVersion?: IPVersion;
  readonly publicIPAddresses?: readonly ReferencedPublicIpAddress[];
  readonly resourceGuid?: string;
}

/** Public IP prefix resource. */
export interface PublicIPPrefix {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PublicIPPrefixPropertiesFormat;
  readonly sku?: PublicIPPrefixSku;
  readonly tags?: TagsObject;
  readonly type?: string;
  readonly zones?: readonly string[];
}

/** Response for ListPublicIpPrefixes API service call. */
export interface PublicIPPrefixListResult {
  readonly nextLink?: string;
  readonly value?: readonly PublicIPPrefix[];
}

/** Tags object for patch operations. */
export interface PublicIPPrefixTagsObject {
  readonly tags?: TagsObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by `PublicIPPrefixes_ListAll` and `PublicIPPrefixes_List`. */
export interface ListParams {
  subscriptionId: string;
  resourceGroupName?: string;
  apiVersion?: string;
}

/** Options accepted by the per-prefix operations. */
export interface PrefixParams {
  subscriptionId: string;
  resourceGroupName: string;
  publicIpPrefixName: string;
  apiVersion?: string;
}

/** Options accepted by `PublicIPPrefixes_Get`. */
export interface GetParams extends PrefixParams {
  expand?: string;
}

/** Options accepted by `PublicIPPrefixes_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends PrefixParams {
  body: PublicIPPrefix;
}

/** Options accepted by `PublicIPPrefixes_UpdateTags`. */
export interface UpdateTagsParams extends PrefixParams {
  body: PublicIPPrefixTagsObject;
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Network Public IP Prefixes API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const prefixes = await client.publicIPPrefixesListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes`
   * — gets all the public IP prefixes in a subscription.
   */
  async publicIPPrefixesListAll(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<PublicIPPrefixListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/publicIPPrefixes";
    return this.request<PublicIPPrefixListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes`
   * — gets all public IP prefixes in a resource group.
   */
  async publicIPPrefixesList(
    params: ListParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<PublicIPPrefixListResult> {
    return this.request<PublicIPPrefixListResult>(
      "GET",
      this.collectionPath(params.subscriptionId, params.resourceGroupName),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}` — gets the specified public IP prefix. */
  async publicIPPrefixesGet(
    params: GetParams,
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "GET",
      this.prefixPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` — creates or updates a public IP prefix. */
  async publicIPPrefixesCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PUT",
      this.prefixPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` — updates public IP prefix tags. */
  async publicIPPrefixesUpdateTags(
    params: UpdateTagsParams,
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PATCH",
      this.prefixPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` — deletes the specified public IP prefix. */
  async publicIPPrefixesDelete(
    params: PrefixParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.prefixPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(subscriptionId: string, resourceGroupName: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/publicIPPrefixes"
    );
  }

  private prefixPath(params: PrefixParams): string {
    return (
      `${this.collectionPath(params.subscriptionId, params.resourceGroupName)}` +
      `/${encodeSegment(params.publicIpPrefixName, "publicIpPrefixName")}`
    );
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
