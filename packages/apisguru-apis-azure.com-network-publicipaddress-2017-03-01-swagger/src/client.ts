/**
 * Zero-dependency TypeScript SDK for the Azure Network public IP address API
 * (`apisguru-apis-azure.com-network-publicipaddress-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the public IP address OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    operationId: "PublicIPAddresses_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** DNS settings of a public IP address. */
export interface PublicIPAddressDnsSettings {
  readonly domainNameLabel?: string;
  readonly fqdn?: string;
  readonly reverseFqdn?: string;
}

/** Wire format properties of a public IP address. */
export interface PublicIPAddressPropertiesFormat {
  readonly dnsSettings?: PublicIPAddressDnsSettings;
  readonly idleTimeoutInMinutes?: number;
  readonly ipAddress?: string;
  readonly provisioningState?: string;
  readonly publicIPAddressVersion?: "IPv4" | "IPv6" | string;
  readonly publicIPAllocationMethod?: "Static" | "Dynamic" | string;
  readonly resourceGuid?: string;
}

/** Public IP address resource. */
export interface PublicIPAddress {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PublicIPAddressPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Response for a list public IP addresses call. */
export interface PublicIPAddressListResult {
  readonly nextLink?: string;
  readonly value?: readonly PublicIPAddress[];
}

/** Constructor options for {@link PublicIPAddressesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-03-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    return encodeSegment(key, params[key] ?? "");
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
 * Typed client for the Azure Network public IP address API.
 *
 * @example
 * const client = new PublicIPAddressesClient({ token: process.env.AZURE_TOKEN });
 * const addresses = await client.listAll(subscriptionId);
 */
export class PublicIPAddressesClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses` - gets all public IP addresses in a subscription. */
  async listAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PublicIPAddressListResult> {
    return this.send<PublicIPAddressListResult>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses", {
        subscriptionId,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses` - gets all public IP addresses in a resource group. */
  async list(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PublicIPAddressListResult> {
    return this.send<PublicIPAddressListResult>(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
        { subscriptionId, resourceGroupName }
      ),
      { signal: options.signal }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}` - deletes the specified public IP address. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    publicIpAddressName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
        { subscriptionId, resourceGroupName, publicIpAddressName }
      ),
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}` - gets the specified public IP address. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    publicIpAddressName: string,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.send<PublicIPAddress>(
      "GET",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
        { subscriptionId, resourceGroupName, publicIpAddressName }
      ),
      { query: { "$expand": params.expand }, signal: options.signal }
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}` - creates or updates a public IP address. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    publicIpAddressName: string,
    body: PublicIPAddress,
    options: RequestOptions = {}
  ): Promise<PublicIPAddress> {
    return this.send<PublicIPAddress>(
      "PUT",
      fillPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
        { subscriptionId, resourceGroupName, publicIpAddressName }
      ),
      { body, signal: options.signal }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new PublicIPAddressesClient(options)`. */
export function createClient(options: ClientOptions = {}): PublicIPAddressesClient {
  return new PublicIPAddressesClient(options);
}
