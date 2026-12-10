/**
 * Zero-dependency TypeScript SDK for Azure Bastion Hosts
 * (`apisguru-apis-azure.com-network-bastionhost-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template listing Bastion Hosts in a subscription. */
export const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts";

/** Path template listing Bastion Hosts in a resource group. */
export const LIST_BY_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts";

/** Path template addressing a single Bastion Host. */
export const BASTION_HOST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_PATH, operationId: "BastionHosts_List" },
  { method: "GET", path: LIST_BY_RESOURCE_GROUP_PATH, operationId: "BastionHosts_ListByResourceGroup" },
  { method: "DELETE", path: BASTION_HOST_PATH, operationId: "BastionHosts_Delete" },
  { method: "GET", path: BASTION_HOST_PATH, operationId: "BastionHosts_Get" },
  { method: "PUT", path: BASTION_HOST_PATH, operationId: "BastionHosts_CreateOrUpdate" },
];

/** Default API version sent as the `api-version` query parameter. */
export const API_VERSION = "2019-07-01";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subresource reference to another Azure resource. */
export interface SubResource {
  id?: string;
}

/** Allocation method for the Bastion Host private IP address. */
export type IpAllocationMethod = "Static" | "Dynamic";

/** Provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Properties of the Bastion Host IP configuration. */
export interface BastionHostIpConfigurationPropertiesFormat {
  privateIPAllocationMethod?: IpAllocationMethod;
  provisioningState?: ProvisioningState;
  publicIPAddress?: SubResource;
  subnet?: SubResource;
}

/** IP configuration of a Bastion Host. */
export interface BastionHostIpConfiguration {
  etag?: string;
  id?: string;
  name?: string;
  type?: string;
  properties?: BastionHostIpConfigurationPropertiesFormat;
}

/** Properties of a Bastion Host resource. */
export interface BastionHostPropertiesFormat {
  dnsName?: string;
  ipConfigurations?: BastionHostIpConfiguration[];
  provisioningState?: ProvisioningState;
}

/** Bastion Host resource. */
export interface BastionHost {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: BastionHostPropertiesFormat;
}

/** Response for the ListBastionHosts API service call. */
export interface BastionHostListResult {
  nextLink?: string;
  value?: BastionHost[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API version sent as `api-version` (default `2019-07-01`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Options shared by every list call (pagination). */
export interface ListOptions extends RequestOptions {
  /** Continuation link returned by a previous list call. */
  nextLink?: string;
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

const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(trimmed);
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Bastion Hosts API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hosts = await client.listBastionHosts("subid");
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = pathTemplate.replace(/\{(\w+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts`. */
  async listBastionHosts(
    subscriptionId: string,
    options: ListOptions = {}
  ): Promise<BastionHostListResult> {
    if (options.nextLink !== undefined) {
      return this.followNextLink(options.nextLink, options);
    }
    return this.request<BastionHostListResult>(
      "GET",
      LIST_PATH,
      { subscriptionId },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts`. */
  async listBastionHostsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: ListOptions = {}
  ): Promise<BastionHostListResult> {
    if (options.nextLink !== undefined) {
      return this.followNextLink(options.nextLink, options);
    }
    return this.request<BastionHostListResult>(
      "GET",
      LIST_BY_RESOURCE_GROUP_PATH,
      { subscriptionId, resourceGroupName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../bastionHosts/{bastionHostName}`. */
  async getBastionHost(
    subscriptionId: string,
    resourceGroupName: string,
    bastionHostName: string,
    options: RequestOptions = {}
  ): Promise<BastionHost> {
    return this.request<BastionHost>(
      "GET",
      BASTION_HOST_PATH,
      { subscriptionId, resourceGroupName, bastionHostName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../bastionHosts/{bastionHostName}`. */
  async createOrUpdateBastionHost(
    subscriptionId: string,
    resourceGroupName: string,
    bastionHostName: string,
    body: BastionHost,
    options: RequestOptions = {}
  ): Promise<BastionHost> {
    return this.request<BastionHost>(
      "PUT",
      BASTION_HOST_PATH,
      { subscriptionId, resourceGroupName, bastionHostName },
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../bastionHosts/{bastionHostName}`. */
  async deleteBastionHost(
    subscriptionId: string,
    resourceGroupName: string,
    bastionHostName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      BASTION_HOST_PATH,
      { subscriptionId, resourceGroupName, bastionHostName },
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  private async followNextLink(
    nextLink: string,
    options: RequestOptions
  ): Promise<BastionHostListResult> {
    const target = new URL(nextLink);
    if (target.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const query: Record<string, string> = {};
    target.searchParams.forEach((value, key) => {
      query[key] = value;
    });
    return this.request<BastionHostListResult>("GET", target.pathname, {}, query, undefined, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
        );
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
