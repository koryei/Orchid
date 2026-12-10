/**
 * Zero-dependency TypeScript SDK for the Azure Public IP Prefix API
 * (`apisguru-apis-azure.com-network-publicipprefix-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const ITEM_PATH = `${GROUP_PATH}/{publicIpPrefixName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "PublicIPPrefixes_ListAll" },
  { method: "GET", path: GROUP_PATH, operationId: "PublicIPPrefixes_List" },
  { method: "DELETE", path: ITEM_PATH, operationId: "PublicIPPrefixes_Delete" },
  { method: "GET", path: ITEM_PATH, operationId: "PublicIPPrefixes_Get" },
  { method: "PATCH", path: ITEM_PATH, operationId: "PublicIPPrefixes_UpdateTags" },
  { method: "PUT", path: ITEM_PATH, operationId: "PublicIPPrefixes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common resource representation. */
export interface ArmResource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Contains the IpTag associated with the object. */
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

/** The current provisioning state. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** IP address version. */
export type IPVersion = "IPv4" | "IPv6";

/** Public IP prefix properties. */
export interface PublicIPPrefixPropertiesFormat {
  ipPrefix?: string;
  ipTags?: IpTag[];
  loadBalancerFrontendIpConfiguration?: SubResource;
  prefixLength?: number;
  provisioningState?: ProvisioningState;
  publicIPAddressVersion?: IPVersion;
  publicIPAddresses?: ReferencedPublicIpAddress[];
  resourceGuid?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIPPrefixSku {
  name?: "Standard";
}

/** Public IP prefix resource. */
export interface PublicIPPrefix extends ArmResource {
  etag?: string;
  properties?: PublicIPPrefixPropertiesFormat;
  sku?: PublicIPPrefixSku;
  zones?: string[];
}

/** Response for ListPublicIpPrefixes API service call. */
export interface PublicIPPrefixListResult {
  nextLink?: string;
  value?: PublicIPPrefix[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-07-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by resource-group-scoped operations. */
  resourceGroupName?: string;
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

/** Options accepted by the resource-group scoped operations. */
export interface ScopeParams {
  subscriptionId?: string;
  resourceGroupName?: string;
}

/** Options accepted by `getPublicIpPrefix`. */
export interface GetPublicIpPrefixParams extends ScopeParams {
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
const DEFAULT_API_VERSION = "2019-07-01";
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
  if (raw.includes("..") || raw.includes("\\") || raw.includes("/")) {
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
 * Typed client for the Azure Public IP Prefix API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, resourceGroupName: "rg1" });
 * const prefixes = await client.listPublicIpPrefixes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private groupOf(resourceGroupName: string | undefined): string {
    const resolved = resourceGroupName ?? this.resourceGroupName;
    if (!resolved) {
      throw new Error("Missing required path parameter: resourceGroupName");
    }
    return resolved;
  }

  private itemPath(resourceGroupName: string | undefined, publicIpPrefixName: string, subscriptionId?: string): string {
    return `${GROUP_PATH.replace("{subscriptionId}", encodeSegment(this.subscriptionOf(subscriptionId))).replace(
      "{resourceGroupName}",
      encodeSegment(this.groupOf(resourceGroupName))
    )}/${encodeSegment(publicIpPrefixName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes` — list all prefixes. */
  async listAllPublicIpPrefixes(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PublicIPPrefixListResult> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<PublicIPPrefixListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Network/publicIPPrefixes`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes`. */
  async listPublicIpPrefixes(params: ScopeParams = {}, options: RequestOptions = {}): Promise<PublicIPPrefixListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    const group = this.groupOf(params.resourceGroupName);
    return this.request<PublicIPPrefixListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        group
      )}/providers/Microsoft.Network/publicIPPrefixes`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` — deletes the specified public IP prefix. */
  async deletePublicIpPrefix(
    publicIpPrefixName: string,
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.itemPath(params.resourceGroupName, publicIpPrefixName, params.subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}` — gets the specified public IP prefix. */
  async getPublicIpPrefix(
    publicIpPrefixName: string,
    params: GetPublicIpPrefixParams = {},
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "GET",
      this.itemPath(params.resourceGroupName, publicIpPrefixName, params.subscriptionId),
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` — updates public IP prefix tags. */
  async updatePublicIpPrefixTags(
    publicIpPrefixName: string,
    body: TagsObject,
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PATCH",
      this.itemPath(params.resourceGroupName, publicIpPrefixName, params.subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` — creates or updates a public IP prefix. */
  async createOrUpdatePublicIpPrefix(
    publicIpPrefixName: string,
    body: PublicIPPrefix,
    params: ScopeParams = {},
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PUT",
      this.itemPath(params.resourceGroupName, publicIpPrefixName, params.subscriptionId),
      {},
      body,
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
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
