/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2018-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
    operationId: "ExpressRoutePorts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
    operationId: "ExpressRoutePortsLocations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
    operationId: "ExpressRoutePortsLocations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
    operationId: "ExpressRoutePorts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
    operationId: "ExpressRoutePorts_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
    operationId: "ExpressRouteLinks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
    operationId: "ExpressRouteLinks_Get",
  },
];

const PORT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}";
const LINKS_PATH = `${PORT_PATH}/links`;
const LINK_PATH = `${LINKS_PATH}/{linkName}`;
const PORTS_BY_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts";
const LOCATIONS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations";
const LOCATION_PATH = `${LOCATIONS_PATH}/{locationName}`;
const PORTS_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts";

/** Physical link child resource of an ExpressRoutePort. */
export interface ExpressRouteLink {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly adminState?: "Enabled" | "Disabled";
    readonly connectorType?: "LC" | "SC";
    readonly interfaceName?: string;
    readonly patchPanelId?: string;
    readonly provisioningState?: string;
    readonly rackId?: string;
    readonly routerName?: string;
  };
}

/** Paged list of ExpressRouteLink resources. */
export interface ExpressRouteLinkListResult {
  readonly value?: readonly ExpressRouteLink[];
  readonly nextLink?: string;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: {
    readonly allocationDate?: string;
    readonly bandwidthInGbps?: number;
    readonly circuits?: readonly { readonly id?: string }[];
    readonly encapsulation?: "Dot1Q" | "QinQ";
    readonly etherType?: string;
    readonly links?: readonly ExpressRouteLink[];
    readonly mtu?: string;
    readonly peeringLocation?: string;
    readonly provisionedBandwidthInGbps?: number;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
  };
}

/** Paged list of ExpressRoutePort resources. */
export interface ExpressRoutePortListResult {
  readonly value?: readonly ExpressRoutePort[];
  readonly nextLink?: string;
}

/** ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: {
    readonly address?: string;
    readonly availableBandwidths?: readonly { readonly offerName?: string; readonly valueInGbps?: number }[];
    readonly contact?: string;
    readonly provisioningState?: string;
  };
}

/** Paged list of ExpressRoutePorts peering locations. */
export interface ExpressRoutePortsLocationListResult {
  readonly value?: readonly ExpressRoutePortsLocation[];
  readonly nextLink?: string;
}

/** Tags-only payload accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-08-01`. */
  apiVersion?: string;
  /** Azure Active Directory bearer token attached as `Authorization`. */
  bearerToken?: string;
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
const DEFAULT_API_VERSION = "2018-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  if (value === "." || value === ".." || value.includes("/")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => pathSegment(params[name] ?? "", name));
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
 * Follow `nextLink` pagination until the last page, aggregating `value` items.
 * A repeated link is treated as a cycle and stops the walk.
 */
export async function collectPages<Item>(
  fetchPage: (
    nextLink?: string
  ) => Promise<{ readonly value?: readonly Item[]; readonly nextLink?: string } | undefined>
): Promise<Item[]> {
  const items: Item[] = [];
  const seen = new Set<string>();
  let nextLink: string | undefined;
  for (;;) {
    const page = await fetchPage(nextLink);
    if (!page) {
      return items;
    }
    if (page.value) {
      items.push(...page.value);
    }
    nextLink = page.nextLink;
    if (!nextLink || seen.has(nextLink)) {
      return items;
    }
    seen.add(nextLink);
  }
}

/**
 * Typed client for the Azure Network ExpressRoutePort API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const ports = await client.listExpressRoutePorts("subid");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new Error(`Invalid request path (SSRF blocked): ${path}`);
    }
    const url = new URL(`${base}${relative}`);
    this.assertOrigin(url);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts` */
  async listExpressRoutePorts(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      PORTS_BY_SUBSCRIPTION,
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations` */
  async listExpressRoutePortsLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    return this.request<ExpressRoutePortsLocationListResult>(
      "GET",
      LOCATIONS_PATH,
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}` */
  async getExpressRoutePortsLocation(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    return this.request<ExpressRoutePortsLocation>(
      "GET",
      LOCATION_PATH,
      { subscriptionId, locationName },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts` */
  async listExpressRoutePortsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    return this.request<ExpressRoutePortListResult>(
      "GET",
      PORTS_BY_GROUP,
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}` */
  async getExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "GET",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../ExpressRoutePorts/{expressRoutePortName}` */
  async createOrUpdateExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PUT",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../ExpressRoutePorts/{expressRoutePortName}` */
  async updateExpressRoutePortTags(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    return this.request<ExpressRoutePort>(
      "PATCH",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../ExpressRoutePorts/{expressRoutePortName}` (long running operation). */
  async deleteExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      PORT_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links` */
  async listExpressRouteLinks(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    return this.request<ExpressRouteLinkListResult>(
      "GET",
      LINKS_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links/{linkName}` */
  async getExpressRouteLink(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    linkName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    return this.request<ExpressRouteLink>(
      "GET",
      LINK_PATH,
      { subscriptionId, resourceGroupName, expressRoutePortName, linkName },
      {},
      undefined,
      options
    );
  }

  /** `GET` an absolute `nextLink` URL returned by a list operation (same origin only). */
  async getByUrl<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(nextLink, this.baseUrl);
    this.assertOrigin(url);
    return this.send<T>("GET", url, undefined, options);
  }

  private assertOrigin(url: URL): void {
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(this.baseUrl).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    return this.send<T>(method, url, body, options);
  }

  private async send<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted) {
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
