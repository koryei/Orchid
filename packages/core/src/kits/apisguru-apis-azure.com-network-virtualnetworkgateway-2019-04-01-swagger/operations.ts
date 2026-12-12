/**
 * The generic request engine of the Azure Network Management SDK.
 *
 * One request function serves every operation: the path template is expanded
 * with hardened, URL-encoded segments, `api-version` and the bearer token are
 * added, and throttled or transient responses are retried with
 * `Retry-After`-aware backoff. {@link OrchidClient.call} dispatches one entry of
 * the endpoint manifest, so no operation is written by hand.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./client";
import {
  ApiError,
  MAX_REQUEST_BODY_BYTES,
  MAX_RESPONSE_BODY_BYTES,
  parseBody,
  redactSecrets,
  redactText,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizePayload,
  sanitizeQueryValue,
  sleep,
} from "./guards";
import type { ClientOptions, PathValue, QueryValue, RequestOptions } from "./types";

/** Default API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
/** Default `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2019-04-01";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(["https:", "http:"]);

/** Query parameters forwarded by the operations that declare one. */
const QUERY_PARAMS: ReadonlyMap<string, readonly string[]> = new Map([
  ["VirtualNetworkGateways_GetAdvertisedRoutes", ["peer"]],
  ["VirtualNetworkGateways_GetBgpPeerStatus", ["peer"]],
  ["VirtualNetworkGateways_Reset", ["gatewayVip"]],
]);

/** True for the scalar values a path or query parameter may carry. */
function isScalar(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const gateways = await client.call("VirtualNetworkGateways_List", { resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: NonNullable<ClientOptions["fetch"]>;
  private refreshInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Endpoint manifest served by this client (100% of the OpenAPI document). */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Operation ids accepted by {@link OrchidClient.call}, one per manifest entry. */
  operationIds(): readonly string[] {
    return SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!ALLOWED_PROTOCOLS.has(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(key, value));
      }
    }
    return url;
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.accessToken;
    if (provider === undefined) {
      return undefined;
    }
    if (typeof provider !== "function") {
      return provider;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve()
        .then(() => provider())
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private buildHeaders(payload: string | undefined, token: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(key, value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", sanitizeHeaderValue("Authorization", `Bearer ${token}`));
    }
    return headers;
  }

  /** One generic request: build the URL, serialize the body, then send with retries. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...query,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    if (payload !== undefined && payload.length > MAX_REQUEST_BODY_BYTES) {
      throw new Error("Request body exceeds size limit");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(payload, await this.resolveToken());
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BODY_BYTES) {
          throw new ApiError("Response body exceeds size limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          redactSecrets(parsed)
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
        throw new Error(redactText(error instanceof Error ? error.message : "Request failed"));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactText(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  /** Dispatches one manifest entry by operation id with its path and query values. */
  async call<T = unknown>(
    operationId: string,
    values: Record<string, unknown> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const pathParams: Record<string, PathValue> = {};
    for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
      const name = match[1] ?? "";
      const value = values[name];
      if (isScalar(value)) {
        pathParams[name] = value;
      }
    }
    const query: Record<string, QueryValue> = {};
    for (const name of QUERY_PARAMS.get(operationId) ?? []) {
      const value = values[name];
      if (isScalar(value)) {
        query[name] = value;
      }
    }
    return this.request<T>(endpoint.method, endpoint.path, pathParams, body, options, query);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
