/**
 * Zero-dependency TypeScript SDK for the Azure Network Management
 * Public IP Addresses API (2019-04-01).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ResourceTags {
  [key: string]: string;
}

export interface SubResource {
  id?: string;
}

export interface PublicIPAddressSku {
  name?: "Basic" | "Standard";
}

export interface IpTag {
  ipTagType?: string;
  tag?: string;
}

export interface DdosCustomPolicy extends SubResource {}

export interface DdosSettings {
  ddosCustomPolicy?: DdosCustomPolicy;
  protectionCoverage?: "Basic" | "Standard";
}

export interface PublicIPAddressDnsSettings {
  domainNameLabel?: string;
  fqdn?: string;
  reverseFqdn?: string;
}

export interface PublicIPAddressPropertiesFormat {
  ddosSettings?: DdosSettings;
  dnsSettings?: PublicIPAddressDnsSettings;
  idleTimeoutInMinutes?: number;
  ipAddress?: string;
  ipConfiguration?: SubResource;
  ipTags?: IpTag[];
  provisioningState?: string;
  publicIPAddressVersion?: "IPv4" | "IPv6";
  publicIPAllocationMethod?: "Static" | "Dynamic";
  publicIPPrefix?: SubResource;
  resourceGuid?: string;
}

export interface PublicIPAddress {
  id?: string;
  location?: string;
  name?: string;
  tags?: ResourceTags;
  type?: string;
  etag?: string;
  properties?: PublicIPAddressPropertiesFormat;
  sku?: PublicIPAddressSku;
  zones?: string[];
}

export interface PublicIPAddressListResult {
  nextLink?: string;
  value?: PublicIPAddress[];
}

export interface TagsObject {
  tags?: ResourceTags;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  subscriptionId?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
    operationId: "PublicIPAddresses_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
    operationId: "PublicIPAddresses_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const raw = pathParams[key];
    if (raw === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathSegment(raw);
  });
  if (resolved.includes("{")) {
    throw new Error("Unresolved path parameter");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface ListAllParams {
  subscriptionId?: string;
}

export interface ListParams {
  subscriptionId?: string;
  resourceGroupName: string;
}

export interface GetParams {
  subscriptionId?: string;
  resourceGroupName: string;
  publicIpAddressName: string;
  expand?: string;
}

export interface DeleteParams {
  subscriptionId?: string;
  resourceGroupName: string;
  publicIpAddressName: string;
}

export interface UpdateTagsParams {
  subscriptionId?: string;
  resourceGroupName: string;
  publicIpAddressName: string;
  body: TagsObject;
}

export interface CreateOrUpdateParams {
  subscriptionId?: string;
  resourceGroupName: string;
  publicIpAddressName: string;
  body: PublicIPAddress;
}

export class PublicIPAddressesClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly subscriptionId: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.subscriptionId = options.subscriptionId;
  }

  private resolveSubscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required");
    }
    return value;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, {
      ...query,
      "api-version": this.apiVersion,
    });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets all the public IP addresses in a subscription. */
  async listAll(params: ListAllParams = {}): Promise<PublicIPAddressListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.request<PublicIPAddressListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
      { subscriptionId },
      {}
    );
  }

  /** Gets all public IP addresses in a resource group. */
  async list(params: ListParams): Promise<PublicIPAddressListResult> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.request<PublicIPAddressListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
      { subscriptionId, resourceGroupName: params.resourceGroupName },
      {}
    );
  }

  /** Gets the specified public IP address in a specified resource group. */
  async get(params: GetParams): Promise<PublicIPAddress> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.request<PublicIPAddress>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        publicIpAddressName: params.publicIpAddressName,
      },
      { $expand: params.expand }
    );
  }

  /** Deletes the specified public IP address. */
  async delete(params: DeleteParams): Promise<void> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        publicIpAddressName: params.publicIpAddressName,
      },
      {}
    );
  }

  /** Updates public IP address tags. */
  async updateTags(params: UpdateTagsParams): Promise<PublicIPAddress> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.request<PublicIPAddress>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        publicIpAddressName: params.publicIpAddressName,
      },
      {},
      params.body
    );
  }

  /** Creates or updates a static or dynamic public IP address. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<PublicIPAddress> {
    const subscriptionId = this.resolveSubscription(params.subscriptionId);
    return this.request<PublicIPAddress>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        publicIpAddressName: params.publicIpAddressName,
      },
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): PublicIPAddressesClient {
  return new PublicIPAddressesClient(options);
}
