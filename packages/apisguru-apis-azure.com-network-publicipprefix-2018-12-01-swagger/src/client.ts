/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP prefix API
 * (`apisguru-apis-azure.com-network-publicipprefix-2018-12-01-swagger`).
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

/** A tag associated with a public IP prefix. */
export interface IpTag {
  readonly ipTagType?: string;
  readonly tag?: string;
}

/** Reference to a subresource such as a load balancer frontend configuration. */
export interface SubResource {
  readonly id?: string;
}

/** Reference to a public IP address consumed by a prefix. */
export interface ReferencedPublicIpAddress {
  readonly id?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIPPrefixSku {
  readonly name?: "Standard";
}

/** Properties of a public IP prefix resource. */
export interface PublicIPPrefixPropertiesFormat {
  readonly ipPrefix?: string;
  readonly ipTags?: readonly IpTag[];
  readonly loadBalancerFrontendIpConfiguration?: SubResource;
  readonly prefixLength?: number;
  readonly provisioningState?: string;
  readonly publicIPAddressVersion?: "IPv4" | "IPv6";
  readonly publicIPAddresses?: readonly ReferencedPublicIpAddress[];
  readonly resourceGuid?: string;
}

/** Public IP prefix resource. */
export interface PublicIPPrefix {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: PublicIPPrefixPropertiesFormat;
  readonly sku?: PublicIPPrefixSku;
  readonly zones?: readonly string[];
}

/** Response for a list public IP prefixes call. */
export interface PublicIPPrefixListResult {
  readonly nextLink?: string;
  readonly value?: readonly PublicIPPrefix[];
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Path parameters shared by the resource-group scoped operations. */
export interface ResourceGroupScopedParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Path parameters for a single named public IP prefix. */
export interface PublicIpPrefixParams extends ResourceGroupScopedParams {
  publicIpPrefixName: string;
}

/** Options for {@link OrchidClient.listAll}. */
export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options for {@link OrchidClient.list}. */
export interface ListParams extends ResourceGroupScopedParams {
  apiVersion?: string;
}

/** Options for {@link OrchidClient.get}. */
export interface GetParams extends PublicIpPrefixParams {
  apiVersion?: string;
  expand?: string;
}

/** Options for {@link OrchidClient.remove}. */
export interface DeleteParams extends PublicIpPrefixParams {
  apiVersion?: string;
}

/** Options for {@link OrchidClient.updateTags}. */
export interface UpdateTagsParams extends PublicIpPrefixParams {
  apiVersion?: string;
  body: TagsObject;
}

/** Options for {@link OrchidClient.createOrUpdate}. */
export interface CreateOrUpdateParams extends PublicIpPrefixParams {
  apiVersion?: string;
  body: PublicIPPrefix;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-12-01`). */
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
const PREFIX_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure Network public IP prefix API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const prefixes = await client.listAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes` —
   * gets all public IP prefixes in a subscription.
   */
  async listAll(params: ListAllParams, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Network/publicIPPrefixes`;
    return this.request<PublicIPPrefixListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes` —
   * gets all public IP prefixes in a resource group.
   */
  async list(params: ListParams, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Network/publicIPPrefixes`;
    return this.request<PublicIPPrefixListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` — deletes the specified public IP prefix. */
  async remove(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    const path = `${this.prefixPath(params)}/${encodeSegment(params.publicIpPrefixName)}`;
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}` — gets the specified public IP prefix. */
  async get(params: GetParams, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    const path = `${this.prefixPath(params)}/${encodeSegment(params.publicIpPrefixName)}`;
    return this.request<PublicIPPrefix>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` — updates public IP prefix tags. */
  async updateTags(params: UpdateTagsParams, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    const path = `${this.prefixPath(params)}/${encodeSegment(params.publicIpPrefixName)}`;
    return this.request<PublicIPPrefix>(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` — creates or updates a public IP prefix. */
  async createOrUpdate(params: CreateOrUpdateParams, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    const path = `${this.prefixPath(params)}/${encodeSegment(params.publicIpPrefixName)}`;
    return this.request<PublicIPPrefix>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private prefixPath(params: ResourceGroupScopedParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Network/publicIPPrefixes`;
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal, body: payload });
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

/** Re-exported for callers that need the resource-group scoped path prefix. */
export const PUBLIC_IP_PREFIXES_PATH = PREFIX_PATH;
