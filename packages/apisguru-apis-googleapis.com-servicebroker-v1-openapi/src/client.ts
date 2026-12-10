/**
 * Zero-dependency TypeScript SDK for the Google Cloud Service Broker API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-servicebroker-v1-openapi.json`.
 */
import type {
  GoogleIamV1Policy,
  GoogleIamV1SetIamPolicyRequest,
  GoogleIamV1TestIamPermissionsRequest,
  GoogleIamV1TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Query parameters shared by every Google API v1 method
 * (the `components.parameters` block of the OpenAPI document).
 */
export interface GoogleCommonQuery {
  /** V1 error format: `1` or `2`. */
  dollarXgafv?: "1" | "2";
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** API key of the calling project. */
  key?: string;
  /** OAuth access token supplied as a query parameter. */
  accessToken?: string;
  /** Upload protocol (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier for server-side applications. */
  quotaUser?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Options accepted by {@link ServiceBrokerClient.getIamPolicy}. */
export interface GetIamPolicyOptions extends GoogleCommonQuery {
  /** Policy format version to be returned (0, 1 or 3). */
  requestedPolicyVersion?: number;
}

/** Configuration for {@link ServiceBrokerClient}. */
export interface ServiceBrokerClientOptions {
  /** API root, defaults to `https://servicebroker.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ServiceBrokerClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ServiceBrokerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ServiceBrokerApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://servicebroker.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one path parameter. Google resource names are hierarchical, so `/`
 * is preserved between segments; traversal, control characters and percent
 * escapes that could re-open traversal are rejected outright.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\0]/.test(raw) || raw.includes("\\")) {
    throw new Error("Path parameter contains forbidden characters");
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/** Maps the typed common query options onto their wire names. */
export function toWireQuery(options: GoogleCommonQuery = {}): Record<string, string | number | boolean | undefined> {
  return {
    "$.xgafv": options.dollarXgafv,
    oauth_token: options.oauthToken,
    callback: options.callback,
    alt: options.alt,
    key: options.key,
    access_token: options.accessToken,
    upload_protocol: options.uploadProtocol,
    prettyPrint: options.prettyPrint,
    quotaUser: options.quotaUser,
    fields: options.fields,
    uploadType: options.uploadType,
  };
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

function isRetryable(err: unknown): boolean {
  if (err instanceof ServiceBrokerApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Service Broker API v1. */
export class ServiceBrokerClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ServiceBrokerClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ServiceBrokerApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ServiceBrokerApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `GET /v1/{resource}:getIamPolicy` - Gets the access control policy for a
   * resource. Returns an empty policy when the resource exists without one.
   */
  getIamPolicy(resource: string, options: GetIamPolicyOptions = {}): Promise<GoogleIamV1Policy> {
    const query = toWireQuery(options);
    query["options.requestedPolicyVersion"] = options.requestedPolicyVersion;
    return this.request<GoogleIamV1Policy>("GET", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query,
    });
  }

  /**
   * `POST /v1/{resource}:setIamPolicy` - Sets the access control policy on a
   * resource, replacing any existing policy.
   */
  setIamPolicy(
    resource: string,
    body: GoogleIamV1SetIamPolicyRequest,
    options: GoogleCommonQuery = {}
  ): Promise<GoogleIamV1Policy> {
    return this.request<GoogleIamV1Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: toWireQuery(options),
      body,
    });
  }

  /**
   * `POST /v1/{resource}:testIamPermissions` - Returns the permissions that a
   * caller has on the specified resource.
   */
  testIamPermissions(
    resource: string,
    body: GoogleIamV1TestIamPermissionsRequest,
    options: GoogleCommonQuery = {}
  ): Promise<GoogleIamV1TestIamPermissionsResponse> {
    return this.request<GoogleIamV1TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: toWireQuery(options),
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "servicebroker.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "servicebroker.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "servicebroker.testIamPermissions" },
];
