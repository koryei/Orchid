/**
 * Zero-dependency TypeScript SDK for the Azure Network Public IP Prefixes API
 * (`apisguru-apis-azure.com-network-publicipprefix-2019-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const PREFIXES_PATH = `${SUBSCRIPTION_BASE}/providers/Microsoft.Network/publicIPPrefixes`;
const GROUP_PATH = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes`;
const PREFIX_PATH = `${GROUP_PATH}/{publicIpPrefixName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PREFIXES_PATH, operationId: "PublicIPPrefixes_ListAll" },
  { method: "GET", path: GROUP_PATH, operationId: "PublicIPPrefixes_List" },
  { method: "DELETE", path: PREFIX_PATH, operationId: "PublicIPPrefixes_Delete" },
  { method: "GET", path: PREFIX_PATH, operationId: "PublicIPPrefixes_Get" },
  { method: "PATCH", path: PREFIX_PATH, operationId: "PublicIPPrefixes_UpdateTags" },
  { method: "PUT", path: PREFIX_PATH, operationId: "PublicIPPrefixes_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by their OpenAPI template name. */
export type PathParams = Readonly<Record<string, string>>;

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** An IP tag associated with a public IP prefix. */
export interface IpTag {
  ipTagType?: string;
  tag?: string;
}

/** Reference to a public IP address. */
export interface ReferencedPublicIpAddress {
  id?: string;
}

/** SKU of a public IP prefix. */
export interface PublicIPPrefixSku {
  name?: string;
}

/** Public IP prefix properties. */
export interface PublicIPPrefixPropertiesFormat {
  ipPrefix?: string;
  ipTags?: IpTag[];
  loadBalancerFrontendIpConfiguration?: SubResource;
  prefixLength?: number;
  provisioningState?: string;
  publicIPAddressVersion?: string;
  publicIPAddresses?: ReferencedPublicIpAddress[];
  resourceGuid?: string;
}

/** Public IP prefix resource. */
export interface PublicIPPrefix {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  etag?: string;
  properties?: PublicIPPrefixPropertiesFormat;
  sku?: PublicIPPrefixSku;
  zones?: string[];
}

/** Response for the ListPublicIpPrefixes API service call. */
export interface PublicIPPrefixListResult {
  value?: PublicIPPrefix[];
  nextLink?: string;
}

/** Tags object for patch operations. */
export interface ResourceTags {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value (default `2019-02-01`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
  /** Poll accepted long-running operations until they settle (default true). */
  waitForCompletion?: boolean;
  /** Maximum long-running-operation polls (default 10). */
  maxPolls?: number;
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PENDING_STATES = new Set<string>(["Updating", "InProgress", "Accepted", "Deleting"]);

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function provisioningState(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }
  const properties = (body as { properties?: unknown }).properties;
  if (typeof properties !== "object" || properties === null) {
    return undefined;
  }
  const state = (properties as { provisioningState?: unknown }).provisioningState;
  return typeof state === "string" ? state : undefined;
}

/**
 * Typed client for the Azure Network Public IP Prefixes API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const prefixes = await client.listAllPublicIpPrefixes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Derive a client identical to this one but pinned to another `api-version`. */
  withApiVersion(apiVersion: string): OrchidClient {
    return new OrchidClient({
      baseUrl: this.baseUrl,
      subscriptionId: this.subscriptionId,
      apiVersion,
      accessToken: this.accessToken,
      headers: { ...this.extraHeaders },
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetch: this.fetchFn,
    });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes` */
  async listAllPublicIpPrefixes(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<PublicIPPrefixListResult> {
    return this.request<PublicIPPrefixListResult>(
      "GET",
      PREFIXES_PATH,
      { subscriptionId: this.subscription(params.subscriptionId) },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes` */
  async listPublicIpPrefixes(
    params: { resourceGroupName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<PublicIPPrefixListResult> {
    return this.request<PublicIPPrefixListResult>(
      "GET",
      GROUP_PATH,
      {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
      },
      {},
      undefined,
      options
    );
  }

  /** `GET .../publicIPPrefixes/{publicIpPrefixName}` */
  async getPublicIpPrefix(
    params: {
      resourceGroupName: string;
      publicIpPrefixName: string;
      subscriptionId?: string;
      expand?: string;
    },
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "GET",
      PREFIX_PATH,
      {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        publicIpPrefixName: params.publicIpPrefixName,
      },
      { "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../publicIPPrefixes/{publicIpPrefixName}` */
  async createOrUpdatePublicIpPrefix(
    params: {
      resourceGroupName: string;
      publicIpPrefixName: string;
      body: PublicIPPrefix;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PUT",
      PREFIX_PATH,
      {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        publicIpPrefixName: params.publicIpPrefixName,
      },
      {},
      params.body,
      options
    );
  }

  /** `PATCH .../publicIPPrefixes/{publicIpPrefixName}` */
  async updatePublicIpPrefixTags(
    params: {
      resourceGroupName: string;
      publicIpPrefixName: string;
      body: ResourceTags;
      subscriptionId?: string;
    },
    options: RequestOptions = {}
  ): Promise<PublicIPPrefix> {
    return this.request<PublicIPPrefix>(
      "PATCH",
      PREFIX_PATH,
      {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        publicIpPrefixName: params.publicIpPrefixName,
      },
      {},
      params.body,
      options
    );
  }

  /** `DELETE .../publicIPPrefixes/{publicIpPrefixName}` */
  async deletePublicIpPrefix(
    params: { resourceGroupName: string; publicIpPrefixName: string; subscriptionId?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      PREFIX_PATH,
      {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
        publicIpPrefixName: params.publicIpPrefixName,
      },
      {},
      undefined,
      options
    );
  }

  private subscription(value: string | undefined): string {
    const resolved = value ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private headersFor(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extraHeaders)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: this.headersFor(payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return (await this.settle(response, parsed, options)) as T;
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Follow `Azure-AsyncOperation` / `Location` until a long-running operation settles. */
  private async settle(
    response: Response,
    parsed: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    if (options.waitForCompletion === false) {
      return parsed;
    }
    const first =
      response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location") ?? undefined;
    if (first === undefined) {
      return parsed;
    }
    const expectedOrigin = new URL(this.baseUrl).origin;
    const maxPolls = options.maxPolls ?? 10;
    let pollUrl = first;
    let current: unknown = parsed;

    for (let poll = 0; poll < maxPolls; poll += 1) {
      if (new URL(pollUrl).origin !== expectedOrigin) {
        throw new Error("Long-running operation URL origin mismatch (SSRF blocked)");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const result = await this.fetchFn(pollUrl, {
          method: "GET",
          headers: this.headersFor(false),
          signal: controller.signal,
        });
        const body = parseBody(await result.text());
        if (!result.ok && result.status !== 202) {
          throw new ApiError(`HTTP ${result.status} polling ${pollUrl}`, result.status, body);
        }
        if (body !== undefined) {
          current = body;
        }
        const state = provisioningState(body);
        const pending = result.status === 202 || (state !== undefined && PENDING_STATES.has(state));
        if (!pending) {
          return current;
        }
        const next = result.headers.get("Location") ?? result.headers.get("Azure-AsyncOperation");
        if (next !== null) {
          pollUrl = next;
        }
        const retryAfter = Number(result.headers.get("Retry-After") ?? "0");
        await sleep(
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 2_000)
            : this.baseDelayMs
        );
      } finally {
        clearTimeout(timer);
      }
    }
    return current;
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
