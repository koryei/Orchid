/**
 * Zero-dependency TypeScript SDK for the Azure Network NatGateways API (2019-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SubResource {
  id?: string;
}

export interface NatGatewaySku {
  name?: "Standard" | string;
}

export interface NatGatewayPropertiesFormat {
  idleTimeoutInMinutes?: number;
  provisioningState?: string;
  publicIpAddresses?: SubResource[];
  publicIpPrefixes?: SubResource[];
  resourceGuid?: string;
  subnets?: SubResource[];
}

export interface NatGateway {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  properties?: NatGatewayPropertiesFormat;
  sku?: NatGatewaySku;
  tags?: Record<string, string>;
  type?: string;
}

export interface NatGatewayListResult {
  nextLink?: string;
  value?: NatGateway[];
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface ListAllParams {
  subscriptionId: string;
  apiVersion?: string;
}

export interface ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

export interface GetParams {
  subscriptionId: string;
  resourceGroupName: string;
  natGatewayName: string;
  apiVersion?: string;
  expand?: string;
}

export interface DeleteParams {
  subscriptionId: string;
  resourceGroupName: string;
  natGatewayName: string;
  apiVersion?: string;
}

export interface UpdateTagsParams extends DeleteParams {
  body: TagsObject;
}

export interface CreateOrUpdateParams extends DeleteParams {
  body: NatGateway;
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways",
    operationId: "NatGateways_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways",
    operationId: "NatGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways/{natGatewayName}",
    operationId: "NatGateways_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-02-01";
const NAT_GATEWAYS = "/providers/Microsoft.Network/natGateways";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string, label: string): string {
  if (!value) {
    throw new Error(`${label} is required`);
  }
  return encodeURIComponent(value);
}

function buildPath(segments: readonly string[]): string {
  return segments.join("");
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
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

export class NatGatewaysClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const signal = options.signal ?? controller.signal;
      try {
        const init: RequestInit = { method, headers, signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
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
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Gets all the Nat Gateways in a subscription (GET .../providers/Microsoft.Network/natGateways). */
  async listAll(params: ListAllParams, options: RequestOptions = {}): Promise<NatGatewayListResult> {
    const sub = encodeSegment(params.subscriptionId, "subscriptionId");
    return this.request<NatGatewayListResult>(
      "GET",
      buildPath(["/subscriptions/", sub, NAT_GATEWAYS]),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Gets all nat gateways in a resource group (GET .../resourceGroups/{rg}/providers/Microsoft.Network/natGateways). */
  async list(params: ListParams, options: RequestOptions = {}): Promise<NatGatewayListResult> {
    const sub = encodeSegment(params.subscriptionId, "subscriptionId");
    const rg = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return this.request<NatGatewayListResult>(
      "GET",
      buildPath(["/subscriptions/", sub, "/resourceGroups/", rg, NAT_GATEWAYS]),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Gets the specified nat gateway in a specified resource group (GET .../natGateways/{name}). */
  async get(params: GetParams, options: RequestOptions = {}): Promise<NatGateway> {
    return this.request<NatGateway>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** Deletes the specified nat gateway (DELETE .../natGateways/{name}). */
  async delete(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** Updates nat gateway tags (PATCH .../natGateways/{name}). */
  async updateTags(params: UpdateTagsParams, options: RequestOptions = {}): Promise<NatGateway> {
    return this.request<NatGateway>(
      "PATCH",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** Creates or updates a nat gateway (PUT .../natGateways/{name}). */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<NatGateway> {
    return this.request<NatGateway>(
      "PUT",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private itemPath(params: DeleteParams): string {
    const sub = encodeSegment(params.subscriptionId, "subscriptionId");
    const rg = encodeSegment(params.resourceGroupName, "resourceGroupName");
    const name = encodeSegment(params.natGatewayName, "natGatewayName");
    return buildPath(["/subscriptions/", sub, "/resourceGroups/", rg, NAT_GATEWAYS, "/", name]);
  }
}

export function createClient(options: ClientOptions = {}): NatGatewaysClient {
  return new NatGatewaysClient(options);
}
