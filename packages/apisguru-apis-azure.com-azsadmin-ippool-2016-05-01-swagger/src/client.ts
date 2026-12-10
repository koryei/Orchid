/**
 * Zero-dependency TypeScript SDK for the Azure Stack Fabric Admin IP pool API
 * (`apisguru-apis-azure.com-azsadmin-ippool-2016-05-01-swagger`).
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

const IP_POOLS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/ipPools";

const IP_POOL_ITEM = `${IP_POOLS_BASE}/{ipPool}`;

/** 100% of the operations defined in the IpPool OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: IP_POOLS_BASE, operationId: "IpPools_List" },
  { method: "GET", path: IP_POOL_ITEM, operationId: "IpPools_Get" },
  { method: "PUT", path: IP_POOL_ITEM, operationId: "IpPools_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Dictionary of string key-value pairs used by IP pool payloads. */
export type StringDictionary = Record<string, string>;

/** Properties of an IP pool. */
export interface IpPoolModel {
  /** The address prefix. */
  readonly addressPrefix?: string;
  /** The ending IP address. */
  readonly endIpAddress?: string;
  /** The number of currently allocated IP addresses. */
  readonly numberOfAllocatedIpAddresses?: number;
  /** The total number of IP addresses. */
  readonly numberOfIpAddresses?: number;
  /** The current number of IP addresses in transition. */
  readonly numberOfIpAddressesInTransition?: number;
  /** The starting IP address. */
  readonly startIpAddress?: string;
}

/** This resource defines the range of IP addresses from which addresses are allocated for nodes within a subnet. */
export interface IpPool {
  /** URI of the resource. */
  readonly id?: string;
  /** The region where the resource is located. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Properties of the IP pool. */
  readonly properties?: IpPoolModel;
  /** List of key-value pairs. */
  readonly tags?: StringDictionary;
  /** Type of resource. */
  readonly type?: string;
}

/** Pageable list of IP pools. */
export interface IpPoolList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of IP pools. */
  readonly value?: readonly IpPool[];
}

/** Constructor options for {@link IpPoolClient}. */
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

/** Parameters identifying one IP pool inside a fabric location. */
export interface IpPoolRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly location: string;
  readonly ipPool: string;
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
 * Typed client for the Azure Stack Fabric Admin IP pool API.
 *
 * @example
 * const client = new IpPoolClient({ token: process.env.AZURE_TOKEN });
 * const pools = await client.listIpPools({ subscriptionId, resourceGroupName, location });
 */
export class IpPoolClient {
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

  /** `GET .../ipPools` - returns a list of all IP pools at a certain location. */
  async listIpPools(
    params: { subscriptionId: string; resourceGroupName: string; location: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<IpPoolList> {
    const path = fillPath(IP_POOLS_BASE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      location: params.location,
    });
    return this.send<IpPoolList>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../ipPools/{ipPool}` - returns the requested IP pool. */
  async getIpPool(ref: IpPoolRef, options: RequestOptions = {}): Promise<IpPool> {
    const path = this.ipPoolPath(ref);
    return this.send<IpPool>("GET", path, { signal: options.signal });
  }

  /** `PUT .../ipPools/{ipPool}` - creates an IP pool (long running, cannot be deleted). */
  async createOrUpdateIpPool(ref: IpPoolRef, body: IpPool, options: RequestOptions = {}): Promise<IpPool> {
    const path = this.ipPoolPath(ref);
    return this.send<IpPool>("PUT", path, { body, signal: options.signal });
  }

  private ipPoolPath(ref: IpPoolRef): string {
    return fillPath(IP_POOL_ITEM, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      location: ref.location,
      ipPool: ref.ipPool,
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

/** Convenience factory mirroring `new IpPoolClient(options)`. */
export function createClient(options: ClientOptions = {}): IpPoolClient {
  return new IpPoolClient(options);
}
