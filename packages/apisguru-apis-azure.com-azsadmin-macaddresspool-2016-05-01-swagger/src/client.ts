/**
 * Zero-dependency TypeScript SDK for the Azure Stack Fabric Admin MAC address
 * pool API (`apisguru-apis-azure.com-azsadmin-macaddresspool-2016-05-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const MAC_POOLS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/macAddressPools";

const MAC_POOL_ITEM = `${MAC_POOLS_BASE}/{macAddressPool}`;

/** 100% of the operations defined in the MacAddressPool OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: MAC_POOLS_BASE, operationId: "MacAddressPools_List" },
  { method: "GET", path: MAC_POOL_ITEM, operationId: "MacAddressPools_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Dictionary of string key-value pairs used by MAC address pool payloads. */
export type StringDictionary = Record<string, string>;

/** Properties of a MAC address pool. */
export interface MacAddressPoolModel {
  /** Ending MAC address. */
  readonly endMacAddress?: string;
  /** Metadata related to the MAC pool. */
  readonly metadata?: StringDictionary;
  /** Number of MAC addresses allocated. */
  readonly numberOfAllocatedMacAddresses?: number;
  /** Number of MAC addresses available. */
  readonly numberOfAvailableMacAddresses?: number;
  /** Starting MAC address. */
  readonly startMacAddress?: string;
}

/** This resource represents a MAC address pool. */
export interface MacAddressPool {
  /** URI of the resource. */
  readonly id?: string;
  /** The region where the resource is located. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Properties of a MAC address pool. */
  readonly properties?: MacAddressPoolModel;
  /** List of key-value pairs. */
  readonly tags?: StringDictionary;
  /** Type of resource. */
  readonly type?: string;
}

/** A pageable list of MAC address pools. */
export interface MacAddressPoolList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of MAC address pools. */
  readonly value?: readonly MacAddressPool[];
}

/** Constructor options for {@link MacAddressPoolClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-05-01`. */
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

/** Parameters identifying one MAC address pool inside a fabric location. */
export interface MacAddressPoolRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly location: string;
  readonly macAddressPool: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Stack Fabric Admin MAC address pool API.
 *
 * @example
 * const client = new MacAddressPoolClient({ token: process.env.AZURE_TOKEN });
 * const pools = await client.listMacAddressPools({ subscriptionId, resourceGroupName, location });
 */
export class MacAddressPoolClient {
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../macAddressPools` - returns a list of all MAC address pools at a location. */
  async listMacAddressPools(
    params: { subscriptionId: string; resourceGroupName: string; location: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<MacAddressPoolList> {
    const path = fillPath(MAC_POOLS_BASE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      location: params.location,
    });
    return this.send<MacAddressPoolList>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../macAddressPools/{macAddressPool}` - returns the requested MAC address pool. */
  async getMacAddressPool(ref: MacAddressPoolRef, options: RequestOptions = {}): Promise<MacAddressPool> {
    const path = this.macAddressPoolPath(ref);
    return this.send<MacAddressPool>("GET", path, { signal: options.signal });
  }

  private macAddressPoolPath(ref: MacAddressPoolRef): string {
    return fillPath(MAC_POOL_ITEM, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      location: ref.location,
      macAddressPool: ref.macAddressPool,
    });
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
          return { status: response.status, data: parsed };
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

/** Convenience factory mirroring `new MacAddressPoolClient(options)`. */
export function createClient(options: ClientOptions = {}): MacAddressPoolClient {
  return new MacAddressPoolClient(options);
}
