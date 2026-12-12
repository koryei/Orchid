/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN As a Service
 * management API (`apisguru-apis-azure.com-network-virtualwan-2018-04-01-swagger`).
 *
 * Every operation is one row of `./endpoints`; the client methods are built
 * from that table in a loop, so endpoint parity is structural rather than
 * hand-written. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */
import { ENDPOINTS } from "./endpoints";
import { camel } from "./names";
import { buildPath } from "./path";
import { redactSecrets, sanitizeHeaderValue, sanitizeJson } from "./security";

export { buildPath };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value tree used by resource payloads. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Loosely typed Azure resource returned by the management API. */
export interface Resource {
  readonly [key: string]: unknown;
}

/** Page of results with an optional continuation link (`x-ms-pageable`). */
export interface PagedResult<T = Resource> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Tags object accepted by every `PATCH ...` operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Request body of `POST .../vpnConfiguration`. */
export interface GetVpnSitesConfigurationRequest {
  vpnSites?: SubResource[];
  outputBlobSasUrl?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Default `api-version` query parameter (default `2018-04-01`). */
  apiVersion?: string;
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

/** Subscription-scoped parameters. */
export interface SubParams {
  subscriptionId: string;
  apiVersion?: string;
}
/** Resource-group-scoped parameters. */
export interface GroupParams extends SubParams {
  resourceGroupName: string;
}
/** VirtualHub-scoped parameters. */
export interface HubParams extends GroupParams {
  virtualHubName: string;
}
/** VirtualWAN-scoped parameters. */
export interface WanParams extends GroupParams {
  VirtualWANName: string;
}
/** VPN gateway-scoped parameters. */
export interface GatewayParams extends GroupParams {
  gatewayName: string;
}
/** VPN site-scoped parameters. */
export interface SiteParams extends GroupParams {
  vpnSiteName: string;
}

/**
 * Typed surface generated from the endpoint table. It is a pure type: the
 * implementation of every method is the single table loop at the bottom of
 * this file.
 */
export interface ClientApi {
  virtualHubsList(p: SubParams, o?: RequestOptions): Promise<PagedResult>;
  virtualWansList(p: SubParams, o?: RequestOptions): Promise<PagedResult>;
  vpnGatewaysList(p: SubParams, o?: RequestOptions): Promise<PagedResult>;
  vpnSitesList(p: SubParams, o?: RequestOptions): Promise<PagedResult>;
  virtualHubsListByResourceGroup(p: GroupParams, o?: RequestOptions): Promise<PagedResult>;
  virtualHubsDelete(p: HubParams, o?: RequestOptions): Promise<Resource | undefined>;
  virtualHubsGet(p: HubParams, o?: RequestOptions): Promise<Resource>;
  virtualHubsUpdateTags(p: HubParams & { body: TagsObject }, o?: RequestOptions): Promise<Resource>;
  virtualHubsCreateOrUpdate(p: HubParams & { body: Resource }, o?: RequestOptions): Promise<Resource>;
  hubVirtualNetworkConnectionsList(p: HubParams, o?: RequestOptions): Promise<PagedResult>;
  hubVirtualNetworkConnectionsGet(p: HubParams & { connectionName: string }, o?: RequestOptions): Promise<Resource>;
  virtualWansListByResourceGroup(p: GroupParams, o?: RequestOptions): Promise<PagedResult>;
  virtualWansDelete(p: WanParams, o?: RequestOptions): Promise<Resource | undefined>;
  virtualWansGet(p: WanParams, o?: RequestOptions): Promise<Resource>;
  virtualWansUpdateTags(p: WanParams & { body: TagsObject }, o?: RequestOptions): Promise<Resource>;
  virtualWansCreateOrUpdate(p: WanParams & { body: Resource }, o?: RequestOptions): Promise<Resource>;
  vpnSitesConfigurationDownload(
    p: GroupParams & { virtualWANName: string; body: GetVpnSitesConfigurationRequest },
    o?: RequestOptions
  ): Promise<Resource | undefined>;
  vpnGatewaysListByResourceGroup(p: GroupParams, o?: RequestOptions): Promise<PagedResult>;
  vpnGatewaysDelete(p: GatewayParams, o?: RequestOptions): Promise<Resource | undefined>;
  vpnGatewaysGet(p: GatewayParams, o?: RequestOptions): Promise<Resource>;
  vpnGatewaysUpdateTags(p: GatewayParams & { body: TagsObject }, o?: RequestOptions): Promise<Resource>;
  vpnGatewaysCreateOrUpdate(p: GatewayParams & { body: Resource }, o?: RequestOptions): Promise<Resource>;
  vpnConnectionsListByVpnGateway(p: GatewayParams, o?: RequestOptions): Promise<PagedResult>;
  vpnConnectionsDelete(p: GatewayParams & { connectionName: string }, o?: RequestOptions): Promise<Resource | undefined>;
  vpnConnectionsGet(p: GatewayParams & { connectionName: string }, o?: RequestOptions): Promise<Resource>;
  vpnConnectionsCreateOrUpdate(
    p: GatewayParams & { connectionName: string; body: Resource },
    o?: RequestOptions
  ): Promise<Resource>;
  vpnSitesListByResourceGroup(p: GroupParams, o?: RequestOptions): Promise<PagedResult>;
  vpnSitesDelete(p: SiteParams, o?: RequestOptions): Promise<Resource | undefined>;
  vpnSitesGet(p: SiteParams, o?: RequestOptions): Promise<Resource>;
  vpnSitesUpdateTags(p: SiteParams & { body: TagsObject }, o?: RequestOptions): Promise<Resource>;
  vpnSitesCreateOrUpdate(p: SiteParams & { body: Resource }, o?: RequestOptions): Promise<Resource>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure VirtualWAN management API.
 *
 * Requests are hardened against origin override, path traversal, prototype
 * pollution, CRLF/header injection and token leakage; bearer-token refresh is
 * single-flight so concurrent callers never race the OAuth endpoint.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const hubs = await client.virtualHubsList({ subscriptionId: "sub-1" });
 */
export interface OrchidClient extends ClientApi {}
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshHandler: (() => Promise<string>) | undefined;
  private pendingRefresh: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Register the OAuth refresh callback used by {@link refreshAccessToken}. */
  setRefreshHandler(handler: (() => Promise<string>) | undefined): void {
    this.refreshHandler = handler;
  }

  /** Number of completed token refreshes (observability for race tests). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Bearer token currently used for outgoing requests. */
  get token(): string | undefined {
    return this.accessToken;
  }

  /**
   * Refresh the bearer token at most once for concurrent callers: every caller
   * arriving while a refresh is in flight awaits the same promise, so a burst
   * of 401s cannot stampede the OAuth endpoint or interleave token writes.
   */
  refreshAccessToken(): Promise<string> {
    if (this.pendingRefresh) {
      return this.pendingRefresh;
    }
    const handler = this.refreshHandler;
    if (!handler) {
      return Promise.reject(new Error("No refresh handler configured"));
    }
    const pending = handler()
      .then((token) => {
        this.accessToken = token;
        this.refreshCount += 1;
        return token;
      })
      .finally(() => {
        this.pendingRefresh = null;
      });
    this.pendingRefresh = pending;
    return pending;
  }

  /** Scrub the bearer token from text that may reach a log or an error. */
  redact(text: string): string {
    return redactSecrets(text, [this.accessToken]);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** Invoke one operation of the table by method and path template. */
  call(
    method: string,
    path: string,
    params: Readonly<Record<string, unknown>>,
    options?: RequestOptions
  ): Promise<PagedResult> {
    const version = params.apiVersion;
    return this.request(
      method,
      buildPath(path, params),
      { "api-version": typeof version === "string" ? version : this.apiVersion },
      params.body,
      options ?? {}
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const safeBody = body === undefined ? undefined : sanitizeJson(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (safeBody !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(safeBody);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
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
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [method, path, operationId] of ENDPOINTS) {
  proto[camel(operationId)] = function (
    this: OrchidClient,
    params: Record<string, unknown>,
    options?: RequestOptions
  ): Promise<PagedResult> {
    return this.call(method, path, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
