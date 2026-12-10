/**
 * Zero-dependency TypeScript SDK for the Google Site Verification API
 * (`apisguru-apis-googleapis.com-siteverification-v1-openapi`).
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
  { method: "POST", path: "/token", operationId: "siteVerification.webResource.getToken" },
  { method: "GET", path: "/webResource", operationId: "siteVerification.webResource.list" },
  { method: "POST", path: "/webResource", operationId: "siteVerification.webResource.insert" },
  { method: "DELETE", path: "/webResource/{id}", operationId: "siteVerification.webResource.delete" },
  { method: "GET", path: "/webResource/{id}", operationId: "siteVerification.webResource.get" },
  { method: "PATCH", path: "/webResource/{id}", operationId: "siteVerification.webResource.patch" },
  { method: "PUT", path: "/webResource/{id}", operationId: "siteVerification.webResource.update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The address and type of a site that is verified or will be verified. */
export interface SiteInfo {
  /** URL when `type` is `SITE`, domain name when `type` is `INET_DOMAIN`. */
  readonly identifier?: string;
  /** Either `SITE` or `INET_DOMAIN`. */
  readonly type?: string;
}

/** A verified website or domain resource. */
export interface WebResource {
  /** Identifier used in the `id` path segment of the item endpoints. */
  readonly id?: string;
  /** Email addresses of all verified owners. */
  readonly owners?: readonly string[];
  /** Address and type of the site. */
  readonly site?: SiteInfo;
}

/** Response of `GET /webResource`. */
export interface WebResourceList {
  readonly items?: readonly WebResource[];
}

/** Request body of `POST /token`. */
export interface GetTokenRequest {
  readonly site?: SiteInfo;
  /** `FILE` or `META` for sites, `DNS` for domains. */
  readonly verificationMethod?: string;
}

/** Response of `POST /token`. */
export interface GetTokenResponse {
  /** Verification method to use in conjunction with the token. */
  readonly method?: string;
  /** The verification token to place on the site or in DNS. */
  readonly token?: string;
}

/** Query parameters shared by every Google API operation. */
export interface StandardParams {
  /** Data format for the response (`json`). */
  alt?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated, use `quotaUser` instead. */
  userIp?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/siteVerification/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function standardQuery(params: StandardParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  const source = params ?? {};
  return {
    alt: source.alt,
    fields: source.fields,
    key: source.key ?? apiKey,
    oauth_token: source.oauth_token,
    prettyPrint: source.prettyPrint,
    quotaUser: source.quotaUser,
    userIp: source.userIp,
  };
}

/**
 * Typed client for the Google Site Verification API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const token = await client.getToken(
 *   { site: { identifier: "example.com", type: "INET_DOMAIN" }, verificationMethod: "DNS" }
 * );
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const prefix = baseUrl.pathname === "/" ? "" : baseUrl.pathname.replace(/\/$/, "");
    if (prefix.length > 0 && url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
      throw new Error("URL path escapes base path (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /token` — get a verification token for placing on a website or domain. */
  async getToken(
    body: GetTokenRequest,
    params: StandardParams = {},
    options: RequestOptions = {}
  ): Promise<GetTokenResponse> {
    return this.request<GetTokenResponse>("POST", "/token", standardQuery(params, this.apiKey), body, options);
  }

  /** `GET /webResource` — list your verified websites and domains. */
  async listWebResources(params: StandardParams = {}, options: RequestOptions = {}): Promise<WebResourceList> {
    return this.request<WebResourceList>("GET", "/webResource", standardQuery(params, this.apiKey), undefined, options);
  }

  /** `POST /webResource` — attempt verification of a website or domain. */
  async insertWebResource(
    verificationMethod: string,
    body: WebResource,
    params: StandardParams = {},
    options: RequestOptions = {}
  ): Promise<WebResource> {
    return this.request<WebResource>(
      "POST",
      "/webResource",
      { verificationMethod, ...standardQuery(params, this.apiKey) },
      body,
      options
    );
  }

  /** `DELETE /webResource/{id}` — relinquish ownership of a website or domain. */
  async deleteWebResource(id: string, params: StandardParams = {}, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `/webResource/${encodeURIComponent(id)}`,
      standardQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /webResource/{id}` — get the most current data for a website or domain. */
  async getWebResource(id: string, params: StandardParams = {}, options: RequestOptions = {}): Promise<WebResource> {
    return this.request<WebResource>(
      "GET",
      `/webResource/${encodeURIComponent(id)}`,
      standardQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `PATCH /webResource/{id}` — modify the list of owners (patch semantics). */
  async patchWebResource(
    id: string,
    body: WebResource,
    params: StandardParams = {},
    options: RequestOptions = {}
  ): Promise<WebResource> {
    return this.request<WebResource>(
      "PATCH",
      `/webResource/${encodeURIComponent(id)}`,
      standardQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `PUT /webResource/{id}` — modify the list of owners of a website or domain. */
  async updateWebResource(
    id: string,
    body: WebResource,
    params: StandardParams = {},
    options: RequestOptions = {}
  ): Promise<WebResource> {
    return this.request<WebResource>(
      "PUT",
      `/webResource/${encodeURIComponent(id)}`,
      standardQuery(params, this.apiKey),
      body,
      options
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
