/**
 * Zero-dependency TypeScript SDK for the Azure ExpressRoutePort API
 * (`apisguru-apis-azure.com-network-expressrouteport-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const EXPRESS_ROUTE_PORTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}";
const EXPRESS_ROUTE_LINKS = `${EXPRESS_ROUTE_PORTS}/links`;

/** 100% of the operations defined in the ExpressRoutePort OpenAPI document. */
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
  { method: "DELETE", path: EXPRESS_ROUTE_PORTS, operationId: "ExpressRoutePorts_Delete" },
  { method: "GET", path: EXPRESS_ROUTE_PORTS, operationId: "ExpressRoutePorts_Get" },
  { method: "PATCH", path: EXPRESS_ROUTE_PORTS, operationId: "ExpressRoutePorts_UpdateTags" },
  { method: "PUT", path: EXPRESS_ROUTE_PORTS, operationId: "ExpressRoutePorts_CreateOrUpdate" },
  { method: "GET", path: EXPRESS_ROUTE_LINKS, operationId: "ExpressRouteLinks_List" },
  { method: "GET", path: `${EXPRESS_ROUTE_LINKS}/{linkName}`, operationId: "ExpressRouteLinks_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** MAC security configuration of an ExpressRoute link. */
export interface ExpressRouteLinkMacSecConfig {
  readonly cakSecretIdentifier?: string;
  readonly cipher?: "gcm-aes-128" | "gcm-aes-256";
  readonly cknSecretIdentifier?: string;
}

/** Properties specific to ExpressRouteLink resources. */
export interface ExpressRouteLinkPropertiesFormat {
  readonly adminState?: "Enabled" | "Disabled";
  readonly connectorType?: "LC" | "SC";
  readonly interfaceName?: string;
  readonly macSecConfig?: ExpressRouteLinkMacSecConfig;
  readonly patchPanelId?: string;
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
  readonly rackId?: string;
  readonly routerName?: string;
}

/** ExpressRouteLink child resource definition. */
export interface ExpressRouteLink extends AzureResource {
  readonly etag?: string;
  readonly properties?: ExpressRouteLinkPropertiesFormat;
}

/** Response for ListExpressRouteLinks API service call. */
export interface ExpressRouteLinkListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteLink[];
}

/** Properties specific to ExpressRoutePort resources. */
export interface ExpressRoutePortPropertiesFormat {
  readonly allocationDate?: string;
  readonly bandwidthInGbps?: number;
  readonly circuits?: readonly { readonly id?: string }[];
  readonly encapsulation?: "Dot1Q" | "QinQ";
  readonly etherType?: string;
  readonly links?: readonly ExpressRouteLink[];
  readonly mtu?: string;
  readonly peeringLocation?: string;
  readonly provisionedBandwidthInGbps?: number;
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
  readonly resourceGuid?: string;
}

/** Identity for the resource. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  readonly userAssignedIdentities?: Readonly<
    Record<string, { readonly clientId?: string; readonly principalId?: string }>
  >;
}

/** ExpressRoutePort resource definition. */
export interface ExpressRoutePort extends AzureResource {
  readonly etag?: string;
  readonly identity?: ResourceIdentity;
  readonly properties?: ExpressRoutePortPropertiesFormat;
}

/** Response for ListExpressRoutePorts API service call. */
export interface ExpressRoutePortListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRoutePort[];
}

/** Real-time inventory of available ExpressRoute port bandwidths. */
export interface ExpressRoutePortsLocationBandwidths {
  readonly offerName?: string;
  readonly valueInGbps?: number;
}

/** Properties specific to ExpressRoutePorts peering location resources. */
export interface ExpressRoutePortsLocationPropertiesFormat {
  readonly address?: string;
  readonly availableBandwidths?: readonly ExpressRoutePortsLocationBandwidths[];
  readonly contact?: string;
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** Definition of the ExpressRoutePorts peering location resource. */
export interface ExpressRoutePortsLocation extends AzureResource {
  readonly properties?: ExpressRoutePortsLocationPropertiesFormat;
}

/** Response for ListExpressRoutePortsLocations API service call. */
export interface ExpressRoutePortsLocationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRoutePortsLocation[];
}

/** Tags object accepted by the patch operation. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Accepted response metadata of an asynchronous Azure operation. */
export interface LongRunningOperationResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link ExpressRoutePortClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-08-01`. */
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
const DEFAULT_API_VERSION = "2019-08-01";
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
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure ExpressRoutePort management API.
 *
 * @example
 * const client = new ExpressRoutePortClient({ token: process.env.AZURE_TOKEN });
 * const ports = await client.listExpressRoutePorts("sub-id");
 */
export class ExpressRoutePortClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts`. */
  async listExpressRoutePorts(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts", {
      subscriptionId,
    });
    return this.send<ExpressRoutePortListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations`. */
  async listExpressRoutePortsLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocationListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      { subscriptionId }
    );
    return this.send<ExpressRoutePortsLocationListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}`. */
  async getExpressRoutePortsLocation(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortsLocation> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      { subscriptionId, locationName }
    );
    return this.send<ExpressRoutePortsLocation>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts`. */
  async listExpressRoutePortsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePortListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ExpressRoutePortListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}`. */
  async getExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    const path = fillPath(EXPRESS_ROUTE_PORTS, { subscriptionId, resourceGroupName, expressRoutePortName });
    return this.send<ExpressRoutePort>("GET", path, { signal: options.signal });
  }

  /** `PUT .../ExpressRoutePorts/{expressRoutePortName}`. */
  async createOrUpdateExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    body: ExpressRoutePort,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    const path = fillPath(EXPRESS_ROUTE_PORTS, { subscriptionId, resourceGroupName, expressRoutePortName });
    return this.send<ExpressRoutePort>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../ExpressRoutePorts/{expressRoutePortName}`. */
  async updateExpressRoutePortTags(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ExpressRoutePort> {
    const path = fillPath(EXPRESS_ROUTE_PORTS, { subscriptionId, resourceGroupName, expressRoutePortName });
    return this.send<ExpressRoutePort>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../ExpressRoutePorts/{expressRoutePortName}`. */
  async deleteExpressRoutePort(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(EXPRESS_ROUTE_PORTS, { subscriptionId, resourceGroupName, expressRoutePortName });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    return this.longRunningResult(result);
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links`. */
  async listExpressRouteLinks(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLinkListResult> {
    const path = fillPath(EXPRESS_ROUTE_LINKS, { subscriptionId, resourceGroupName, expressRoutePortName });
    return this.send<ExpressRouteLinkListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../ExpressRoutePorts/{expressRoutePortName}/links/{linkName}`. */
  async getExpressRouteLink(
    subscriptionId: string,
    resourceGroupName: string,
    expressRoutePortName: string,
    linkName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteLink> {
    const path = fillPath(`${EXPRESS_ROUTE_LINKS}/{linkName}`, {
      subscriptionId,
      resourceGroupName,
      expressRoutePortName,
      linkName,
    });
    return this.send<ExpressRouteLink>("GET", path, { signal: options.signal });
  }

  private longRunningResult(result: RawResult): LongRunningOperationResult {
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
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

/** Convenience factory mirroring `new ExpressRoutePortClient(options)`. */
export function createClient(options: ClientOptions = {}): ExpressRoutePortClient {
  return new ExpressRoutePortClient(options);
}
