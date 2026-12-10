/**
 * Zero-dependency TypeScript SDK for the Cloud Identity-Aware Proxy API
 * (`apisguru-apis-googleapis.com-iap-v1beta1-openapi`).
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
  { method: "POST", path: "/v1beta1/{resource}:getIamPolicy", operationId: "iap.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "iap.setIamPolicy" },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "iap.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A textual expression in the Common Expression Language (CEL) syntax. */
export interface Expr {
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
  readonly title?: string;
}

/** Associates `members`, or principals, with a `role`. */
export interface Binding {
  readonly condition?: Expr;
  readonly members?: readonly string[];
  readonly role?: string;
}

/** An IAM policy specifying access controls for Google Cloud resources. */
export interface Policy {
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
  readonly version?: number;
}

/** Encapsulates settings provided to `getIamPolicy`. */
export interface GetPolicyOptions {
  readonly requestedPolicyVersion?: number;
}

/** Request message for the `getIamPolicy` method. */
export interface GetIamPolicyRequest {
  readonly options?: GetPolicyOptions;
}

/** Request message for the `setIamPolicy` method. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
}

/** Request message for the `testIamPermissions` method. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response message for the `testIamPermissions` method. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** The standard Google API system query parameters (`components/parameters`). */
export interface SystemParams {
  /** V1 error format (`1` or `2`), sent as `$.xgafv`. */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response: `json`, `media` or `proto`. */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string (max 40 chars) used for quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Constructor options for {@link IapClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://iap.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeResource(resource: string): string {
  if (resource.length === 0) {
    throw new Error("resource must not be empty");
  }
  if (/[\r\n]/.test(resource)) {
    throw new Error("Invalid CRLF sequence in resource");
  }
  if (resource.includes("..")) {
    throw new Error("Path traversal in resource is not allowed");
  }
  return resource.replace(/^\/+/, "");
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

function systemQuery(params: SystemParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {
    "$.xgafv": params?.xgafv,
    access_token: params?.accessToken,
    alt: params?.alt,
    callback: params?.callback,
    fields: params?.fields,
    key: params?.key ?? apiKey,
    oauth_token: params?.oauthToken,
    prettyPrint: params?.prettyPrint,
    quotaUser: params?.quotaUser,
    upload_protocol: params?.uploadProtocol,
    uploadType: params?.uploadType,
  };
  return query;
}

/**
 * Typed client for the Cloud Identity-Aware Proxy API.
 *
 * @example
 * const client = new IapClient({ accessToken: process.env.ACCESS_TOKEN });
 * const policy = await client.getIamPolicy("projects/123/iap_web");
 */
export class IapClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the `{resource}` template of an endpoint path. */
  resourcePath(template: string, resource: string): string {
    return template.replace("{resource}", sanitizeResource(resource));
  }

  /**
   * `POST /v1beta1/{resource}:getIamPolicy` (operationId `iap.getIamPolicy`) —
   * gets the access control policy for an IAP protected resource.
   */
  async getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "/v1beta1/{resource}:getIamPolicy",
      resource,
      body,
      systemQuery(params, this.apiKey),
      options
    );
  }

  /**
   * `POST /v1beta1/{resource}:setIamPolicy` (operationId `iap.setIamPolicy`) —
   * sets the access control policy for an IAP protected resource, replacing
   * the existing policy.
   */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest = {},
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "/v1beta1/{resource}:setIamPolicy",
      resource,
      body,
      systemQuery(params, this.apiKey),
      options
    );
  }

  /**
   * `POST /v1beta1/{resource}:testIamPermissions`
   * (operationId `iap.testIamPermissions`) — returns the permissions that the
   * caller has on an IAP protected resource.
   */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest = {},
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "/v1beta1/{resource}:testIamPermissions",
      resource,
      body,
      systemQuery(params, this.apiKey),
      options
    );
  }

  private async request<T>(
    template: string,
    resource: string,
    body: unknown,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const path = this.resourcePath(template, resource);
    const url = this.buildUrl(path, query);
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
        headers.set("Content-Type", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new IapClient(options)`. */
export function createClient(options: ClientOptions = {}): IapClient {
  return new IapClient(options);
}
