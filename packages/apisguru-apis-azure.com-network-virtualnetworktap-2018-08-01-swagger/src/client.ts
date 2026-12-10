/**
 * Zero-dependency TypeScript SDK for the Azure Network VirtualNetworkTaps API
 * (Microsoft.Network, api-version 2018-08-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Common Azure resource envelope. */
export interface AzureResource {
  id?: string;
  location?: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
}

export interface NetworkInterfaceIpConfiguration extends AzureResource {
  etag?: string;
  properties?: Record<string, unknown>;
}

export interface NetworkInterfaceTapConfiguration extends AzureResource {
  etag?: string;
  properties?: Record<string, unknown>;
}

export interface FrontendIpConfiguration extends AzureResource {
  etag?: string;
  properties?: Record<string, unknown>;
}

export interface VirtualNetworkTapPropertiesFormat {
  destinationLoadBalancerFrontEndIPConfiguration?: FrontendIpConfiguration;
  destinationNetworkInterfaceIPConfiguration?: NetworkInterfaceIpConfiguration;
  destinationPort?: number;
  readonly networkInterfaceTapConfigurations?: NetworkInterfaceTapConfiguration[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

export interface VirtualNetworkTap extends AzureResource {
  etag?: string;
  properties?: VirtualNetworkTapPropertiesFormat;
}

export interface VirtualNetworkTapListResult {
  nextLink?: string;
  value?: VirtualNetworkTap[];
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface RequestContext {
  /** Client API version, defaults to the SDK's pinned `2018-08-01`. */
  apiVersion?: string;
  /** Abort signal forwarded to the underlying fetch call. */
  signal?: AbortSignal;
}

export interface ListAllParams extends RequestContext {
  subscriptionId: string;
}

export interface ListByResourceGroupParams extends RequestContext {
  subscriptionId: string;
  resourceGroupName: string;
}

export interface TapParams extends RequestContext {
  subscriptionId: string;
  resourceGroupName: string;
  tapName: string;
}

export interface UpdateTagsParams extends TapParams {
  body: TagsObject;
}

export interface CreateOrUpdateParams extends TapParams {
  body: VirtualNetworkTap;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  /** Bearer token (or any pre-shared credential) sent as `Authorization`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01";

const SUBSCRIPTION_TAPS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps";
const GROUP_TAPS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps";
const TAP = `${GROUP_TAPS}/{tapName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SUBSCRIPTION_TAPS, operationId: "VirtualNetworkTaps_ListAll" },
  { method: "GET", path: GROUP_TAPS, operationId: "VirtualNetworkTaps_ListByResourceGroup" },
  { method: "DELETE", path: TAP, operationId: "VirtualNetworkTaps_Delete" },
  { method: "GET", path: TAP, operationId: "VirtualNetworkTaps_Get" },
  { method: "PATCH", path: TAP, operationId: "VirtualNetworkTaps_UpdateTags" },
  { method: "PUT", path: TAP, operationId: "VirtualNetworkTaps_CreateOrUpdate" },
];

function parseBaseUrl(baseUrl: string): URL {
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

export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(value, key);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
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

export class VirtualNetworkTapsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { Accept: "application/json", ...options.headers };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const payload = body === undefined ? undefined : JSON.stringify(body);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (signal) {
        if (signal.aborted) controller.abort();
        else signal.addEventListener("abort", onAbort, { once: true });
      }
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
        if (signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Gets all the VirtualNetworkTaps in a subscription. `GET` list-all. */
  async listAll(params: ListAllParams): Promise<VirtualNetworkTapListResult> {
    const path = expandPath(SUBSCRIPTION_TAPS, {
      subscriptionId: params.subscriptionId,
    });
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      params.signal
    );
  }

  /** Gets all the VirtualNetworkTaps in a resource group. `GET` list-by-group. */
  async listByResourceGroup(
    params: ListByResourceGroupParams
  ): Promise<VirtualNetworkTapListResult> {
    const path = expandPath(GROUP_TAPS, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<VirtualNetworkTapListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      params.signal
    );
  }

  /** Gets information about the specified virtual network tap. `GET` by name. */
  async get(params: TapParams): Promise<VirtualNetworkTap> {
    const path = expandPath(TAP, this.tapPathParams(params));
    return this.request<VirtualNetworkTap>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      params.signal
    );
  }

  /** Creates or updates a Virtual Network Tap. `PUT` by name. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<VirtualNetworkTap> {
    const path = expandPath(TAP, this.tapPathParams(params));
    return this.request<VirtualNetworkTap>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      params.signal
    );
  }

  /** Updates a VirtualNetworkTap's tags. `PATCH` by name. */
  async updateTags(params: UpdateTagsParams): Promise<VirtualNetworkTap> {
    const path = expandPath(TAP, this.tapPathParams(params));
    return this.request<VirtualNetworkTap>(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      params.signal
    );
  }

  /** Deletes the specified virtual network tap. `DELETE` by name. */
  async delete(params: TapParams): Promise<void> {
    const path = expandPath(TAP, this.tapPathParams(params));
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      params.signal
    );
  }

  private tapPathParams(params: TapParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      tapName: params.tapName,
    };
  }
}

export function createClient(options: ClientOptions = {}): VirtualNetworkTapsClient {
  return new VirtualNetworkTapsClient(options);
}
