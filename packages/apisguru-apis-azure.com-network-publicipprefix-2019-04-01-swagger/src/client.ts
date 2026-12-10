/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-publicipprefix-2019-04-01-swagger`).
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

/** A tag set applied to an Azure resource. */
export type Tags = Record<string, string>;

/** Tag payload accepted by `PATCH .../{publicIpPrefixName}`. */
export interface TagsObject {
  tags?: Tags;
}

/** An IP tag attached to a public IP prefix. */
export interface IpTag {
  ipTagType?: string;
  tag?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Reference to a public IP address. */
export interface ReferencedPublicIpAddress {
  id?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIPPrefixSku {
  name?: "Standard";
}

/** Public IP prefix properties. */
export interface PublicIPPrefixPropertiesFormat {
  ipPrefix?: string;
  ipTags?: IpTag[];
  loadBalancerFrontendIpConfiguration?: SubResource;
  prefixLength?: number;
  provisioningState?: string;
  publicIPAddressVersion?: "IPv4" | "IPv6";
  publicIPAddresses?: ReferencedPublicIpAddress[];
  resourceGuid?: string;
}

/** Public IP prefix resource. */
export interface PublicIPPrefix {
  id?: string;
  location?: string;
  readonly name?: string;
  tags?: Tags;
  readonly type?: string;
  etag?: string;
  properties?: PublicIPPrefixPropertiesFormat;
  sku?: PublicIPPrefixSku;
  zones?: string[];
}

/** Response for the list public IP prefixes operations. */
export interface PublicIPPrefixListResult {
  nextLink?: string;
  value?: PublicIPPrefix[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used for the `{subscriptionId}` path parameter. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query value (default `2019-04-01`). */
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

/** Parameters shared by every operation of this API. */
export interface ScopeParams {
  /** Overrides the client subscription id. */
  subscriptionId?: string;
}

/** Parameters for `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes`. */
export type ListAllParams = ScopeParams;

/** Parameters for `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes`. */
export interface ListParams extends ScopeParams {
  resourceGroupName: string;
}

/** Parameters for `GET .../publicIPPrefixes/{publicIpPrefixName}`. */
export interface GetParams extends ListParams {
  publicIpPrefixName: string;
  /** Expands referenced resources. */
  expand?: string;
}

/** Parameters for `DELETE .../publicIPPrefixes/{publicIpPrefixName}`. */
export interface DeleteParams extends ListParams {
  publicIpPrefixName: string;
}

/** Parameters for `PATCH .../publicIPPrefixes/{publicIpPrefixName}`. */
export interface UpdateTagsParams extends DeleteParams {
  body: TagsObject;
}

/** Parameters for `PUT .../publicIPPrefixes/{publicIpPrefixName}`. */
export interface CreateOrUpdateParams extends DeleteParams {
  body: PublicIPPrefix;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RESOURCE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path segment");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("..") || encoded.includes("%2F") || encoded.includes("%5C")) {
    throw new Error("Invalid path traversal sequence in path segment");
  }
  return encoded;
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
 * Typed client for the Azure Network Management public IP prefix API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const prefixes = await client.listAll();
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

  private requireSubscription(params: ScopeParams): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    return encodeSegment(subscriptionId);
  }

  private resourcePath(params: ListParams): string {
    const subscription = this.requireSubscription(params);
    const group = encodeSegment(params.resourceGroupName);
    return RESOURCE_PATH.replace("{subscriptionId}", subscription).replace("{resourceGroupName}", group);
  }

  private itemPath(params: DeleteParams): string {
    return `${this.resourcePath(params)}/${encodeSegment(params.publicIpPrefixName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes` */
  async listAll(params: ListAllParams = {}, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    return this.request<PublicIPPrefixListResult>(
      "GET",
      `/subscriptions/${this.requireSubscription(params)}/providers/Microsoft.Network/publicIPPrefixes`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes` */
  async list(params: ListParams, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    return this.request<PublicIPPrefixListResult>(
      "GET",
      this.resourcePath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}` */
  async get(params: GetParams, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "GET",
      this.itemPath(params),
      { "api-version": this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` */
  async createOrUpdate(params: CreateOrUpdateParams, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PUT",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` */
  async updateTags(params: UpdateTagsParams, options: RequestOptions = {}): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PATCH",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` */
  async delete(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      undefined,
      options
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
        if (this.accessToken) {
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
