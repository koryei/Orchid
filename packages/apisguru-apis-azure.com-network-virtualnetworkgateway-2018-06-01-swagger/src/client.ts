/**
 * Zero-dependency TypeScript SDK for the Azure Network Virtual Network Gateway
 * API (`apisguru-apis-azure.com-network-virtualnetworkgateway-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described by one compact row in {@link ENDPOINT_TABLE};
 * the request machinery is generic, which keeps the bundle tiny.
 */

import { redactSecrets, safeHeaderName, safeHeaderValue, safePathSegment, safeQueryEntry, sanitizeJson } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scope prefix shared by every operation of this API. */
const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

/**
 * One row per operation: `METHOD <path suffix> <operationId>`.
 * Kept as a single string so the whole catalogue costs a few hundred bytes.
 */
const ENDPOINT_TABLE = [
  "GET /connections VirtualNetworkGatewayConnections_List",
  "DELETE /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_Delete",
  "GET /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_Get",
  "PATCH /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_UpdateTags",
  "PUT /connections/{virtualNetworkGatewayConnectionName} VirtualNetworkGatewayConnections_CreateOrUpdate",
  "GET /connections/{virtualNetworkGatewayConnectionName}/sharedkey VirtualNetworkGatewayConnections_GetSharedKey",
  "PUT /connections/{virtualNetworkGatewayConnectionName}/sharedkey VirtualNetworkGatewayConnections_SetSharedKey",
  "POST /connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset VirtualNetworkGatewayConnections_ResetSharedKey",
  "POST /connections/{virtualNetworkGatewayConnectionName}/vpndeviceconfigurationscript VirtualNetworkGateways_VpnDeviceConfigurationScript",
  "GET /localNetworkGateways LocalNetworkGateways_List",
  "DELETE /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_Delete",
  "GET /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_Get",
  "PATCH /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_UpdateTags",
  "PUT /localNetworkGateways/{localNetworkGatewayName} LocalNetworkGateways_CreateOrUpdate",
  "GET /virtualNetworkGateways VirtualNetworkGateways_List",
  "DELETE /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_Delete",
  "GET /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_Get",
  "PATCH /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_UpdateTags",
  "PUT /virtualNetworkGateways/{virtualNetworkGatewayName} VirtualNetworkGateways_CreateOrUpdate",
  "GET /virtualNetworkGateways/{virtualNetworkGatewayName}/connections VirtualNetworkGateways_ListConnections",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage VirtualNetworkGateways_Generatevpnclientpackage",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile VirtualNetworkGateways_GenerateVpnProfile",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes VirtualNetworkGateways_GetAdvertisedRoutes",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus VirtualNetworkGateways_GetBgpPeerStatus",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes VirtualNetworkGateways_GetLearnedRoutes",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnclientipsecparameters VirtualNetworkGateways_GetVpnclientIpsecParameters",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/getvpnprofilepackageurl VirtualNetworkGateways_GetVpnProfilePackageUrl",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/reset VirtualNetworkGateways_Reset",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/resetvpnclientsharedkey VirtualNetworkGateways_ResetVpnClientSharedKey",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters VirtualNetworkGateways_SetVpnclientIpsecParameters",
  "POST /virtualNetworkGateways/{virtualNetworkGatewayName}/supportedvpndevices VirtualNetworkGateways_SupportedVpnDevices",
].join("\n");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.split("\n").map((row) => {
  const [method = "", suffix = "", operationId = ""] = row.split(" ");
  return { method, path: `${BASE}${suffix}`, operationId };
});

/** Look up one operation by its `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the Azure resource manager. */
export type JsonObject = Record<string, unknown>;

/** Path parameters, keyed by the placeholder name used in the OpenAPI path. */
export type PathParams = Record<string, string | undefined>;

/** Extra query parameters of one call. */
export type QueryParams = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Per-call arguments shared by every operation. */
export interface RequestArgs {
  /** Values for the `{placeholders}` of the operation path. */
  params?: PathParams;
  /** Extra query parameters (merged over `api-version`). */
  query?: QueryParams;
  /** JSON request body. */
  body?: unknown;
  /** Caller abort signal. */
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE = new Set([429, 502, 503, 504]);
const UNSAFE_PATH = /\\|\/\/|(^|\/)\.\.?(\/|$)/;
const ABORTED = "Request aborted";

/** Interpolate and percent-encode every `{placeholder}` of a path template. */
export function fillPath(template: string, params: PathParams = {}): string {
  if (UNSAFE_PATH.test(template)) {
    throw new Error("Unsafe request path rejected");
  }
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => safePathSegment(params[key], key));
}

/** Sleep that rejects as soon as the caller aborts, so backoff never outlives a cancel. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new Error(ABORTED));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error(ABORTED));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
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
 * Typed client for the Azure Network Virtual Network Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateway = await client.call("VirtualNetworkGateways_Get", {
 *   params: { subscriptionId, resourceGroupName, virtualNetworkGatewayName },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private refreshFlight: Promise<string> | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    if (UNSAFE_PATH.test(path)) {
      throw new Error("Unsafe request path rejected");
    }
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    const protocol = url.protocol;
    if (protocol !== "https:" && protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const key of Object.keys(query)) {
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryEntry(key, value));
      }
    }
    return url;
  }

  /**
   * Refresh the bearer token exactly once for concurrent callers.
   * A synchronously throwing provider becomes a shared rejection instead of
   * an uncaught throw, so a race can never fan out or leak an in-flight slot.
   */
  refreshAccessToken(provider: () => Promise<string>): Promise<string> {
    const flight =
      this.refreshFlight ??
      (this.refreshFlight = new Promise<string>((resolve, reject) => {
        resolve(provider());
      })
        .then((token) => {
          this.token = token;
          return token;
        })
        .finally(() => {
          this.refreshFlight = undefined;
        }));
    return flight;
  }

  /** Invoke one operation by its `operationId`. */
  async call<T = unknown>(operationId: string, args: RequestArgs = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, args);
  }

  /** Execute an HTTP request against one path template. */
  async request<T = unknown>(method: string, template: string, args: RequestArgs = {}): Promise<T> {
    const url = this.buildUrl(fillPath(template, args.params), args.query);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (args.signal?.aborted) {
        throw new Error(ABORTED);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      args.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderName(key), safeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (args.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(sanitizeJson(args.body));
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), args.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (args.signal?.aborted) {
          throw new Error(ABORTED);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), args.signal);
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecrets(message, [this.token]));
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forward);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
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
