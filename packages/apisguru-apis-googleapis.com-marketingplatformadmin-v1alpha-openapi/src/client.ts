/**
 * Zero-dependency TypeScript SDK for the Google Marketing Platform Admin API
 * (`marketingplatformadmin.googleapis.com` v1alpha).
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
    method: "POST",
    path: "/v1alpha/{analyticsAccountLink}:setPropertyServiceLevel",
    operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.setPropertyServiceLevel",
  },
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.delete",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/analyticsAccountLinks",
    operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/analyticsAccountLinks",
    operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter (resource names may contain slashes). */
export type PathValue = string | number;

/** Verification state of the Analytics account link. */
export type LinkVerificationState =
  | "LINK_VERIFICATION_STATE_UNSPECIFIED"
  | "LINK_VERIFICATION_STATE_VERIFIED"
  | "LINK_VERIFICATION_STATE_NOT_VERIFIED";

/** Service level assigned to an Analytics property. */
export type AnalyticsServiceLevel =
  | "ANALYTICS_SERVICE_LEVEL_UNSPECIFIED"
  | "ANALYTICS_SERVICE_LEVEL_STANDARD"
  | "ANALYTICS_SERVICE_LEVEL_360";

/** A resource message representing the link between a Google Analytics account and a GMP organization. */
export interface AnalyticsAccountLink {
  readonly analyticsAccount?: string;
  readonly displayName?: string;
  readonly linkVerificationState?: LinkVerificationState;
  readonly name?: string;
}

/** A generic empty message returned by delete operations. */
export interface Empty {
  readonly [key: string]: never;
}

/** Response message for ListAnalyticsAccountLinks. */
export interface ListAnalyticsAccountLinksResponse {
  readonly analyticsAccountLinks?: readonly AnalyticsAccountLink[];
  readonly nextPageToken?: string;
}

/** Request message for SetPropertyServiceLevel. */
export interface SetPropertyServiceLevelRequest {
  readonly analyticsProperty?: string;
  readonly serviceLevel?: AnalyticsServiceLevel;
}

/** Response message for SetPropertyServiceLevel. */
export interface SetPropertyServiceLevelResponse {
  readonly [key: string]: never;
}

/** Common Google API system query parameters. */
export interface CommonQueryParams {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Query parameters of the `analyticsAccountLinks.list` operation. */
export interface ListAnalyticsAccountLinksParams extends CommonQueryParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Constructor options for {@link MarketingPlatformAdminClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://marketingplatformadmin.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SEGMENT_ALLOWED = /^[A-Za-z0-9._~@!$&'()*+,;=-]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === ".." || !SEGMENT_ALLOWED.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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

function toQuery(params: CommonQueryParams | undefined): Record<string, QueryValue> {
  if (!params) {
    return {};
  }
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Marketing Platform Admin API.
 *
 * @example
 * const client = new MarketingPlatformAdminClient();
 * const links = await client.listAnalyticsAccountLinks("organizations/123");
 */
export class MarketingPlatformAdminClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `GET /v1alpha/{parent}/analyticsAccountLinks` — list the Analytics account links of an organization. */
  async listAnalyticsAccountLinks(
    parent: string,
    params: ListAnalyticsAccountLinksParams = {},
    options: RequestOptions = {}
  ): Promise<ListAnalyticsAccountLinksResponse> {
    const query: Record<string, QueryValue> = {
      ...toQuery(params),
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListAnalyticsAccountLinksResponse>(
      "GET",
      "/v1alpha/{parent}/analyticsAccountLinks",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha/{parent}/analyticsAccountLinks` — link an Analytics account to an organization. */
  async createAnalyticsAccountLink(
    parent: string,
    body: AnalyticsAccountLink,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<AnalyticsAccountLink> {
    return this.request<AnalyticsAccountLink>(
      "POST",
      "/v1alpha/{parent}/analyticsAccountLinks",
      { parent },
      toQuery(params),
      body,
      options
    );
  }

  /** `DELETE /v1alpha/{name}` — detach an Analytics account from an organization. */
  async deleteAnalyticsAccountLink(
    name: string,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1alpha/{name}", { name }, toQuery(params), undefined, options);
  }

  /** `POST /v1alpha/{analyticsAccountLink}:setPropertyServiceLevel` — update the service level of a property. */
  async setPropertyServiceLevel(
    analyticsAccountLink: string,
    body: SetPropertyServiceLevelRequest,
    params: CommonQueryParams = {},
    options: RequestOptions = {}
  ): Promise<SetPropertyServiceLevelResponse> {
    return this.request<SetPropertyServiceLevelResponse>(
      "POST",
      "/v1alpha/{analyticsAccountLink}:setPropertyServiceLevel",
      { analyticsAccountLink },
      toQuery(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new MarketingPlatformAdminClient(options)`. */
export function createClient(options: ClientOptions = {}): MarketingPlatformAdminClient {
  return new MarketingPlatformAdminClient(options);
}
