/**
 * Zero-dependency TypeScript SDK for the FORTNITE REST API
 * (`apisguru-apis-skynewz-api-fortnite.herokuapp.com-3.1.5-swagger`).
 *
 * Built only on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/check", operationId: "getCheck" },
  { method: "GET", path: "/news", operationId: "getNews" },
  { method: "POST", path: "/oauth/token", operationId: "postOauthToken" },
  { method: "GET", path: "/pve/info", operationId: "getPveInfo" },
  { method: "GET", path: "/pve/user/{username}", operationId: "getPveUserByUsername" },
  { method: "GET", path: "/stats/id/{plateform}/{id}", operationId: "getStatsById" },
  { method: "GET", path: "/stats/{plateform}/{username}", operationId: "getStatsByUsername" },
  { method: "GET", path: "/store", operationId: "getStore" },
  { method: "GET", path: "/user/{plateform}/{username}", operationId: "getUserByUsername" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely-typed JSON object returned by the more dynamic endpoints. */
export type JsonObject = Readonly<Record<string, unknown>>;

/** Payload of `GET /check`. */
export interface CheckResponse {
  readonly status?: boolean;
}

/** One news block of `GET /news`. */
export interface NewsEntry {
  readonly _type?: string;
  readonly title?: string;
  readonly body?: string;
  readonly image?: string;
}

/** Payload of `GET /news`. */
export interface NewsResponse {
  readonly br?: NewsEntry;
  readonly common?: NewsEntry;
  readonly loginmessage?: NewsEntry;
  readonly survivalmessage?: NewsEntry;
}

/** Form body of `POST /oauth/token`. */
export interface OAuthTokenRequest {
  readonly email: string;
  readonly password: string;
}

/** Payload of `POST /oauth/token` (the upstream field name is kept verbatim). */
export interface OAuthTokenResponse {
  readonly access_toekn?: string;
  readonly expiresIn?: string;
}

/** Identity block embedded in a stats payload. */
export interface PlayerInfo {
  readonly accountId?: number;
  readonly plateform?: string;
  readonly username?: string;
}

/** Aggregated player stats payload. */
export interface PlayerStats {
  readonly info?: PlayerInfo;
  readonly group?: JsonObject;
  readonly lifetimeStats?: JsonObject;
}

/** Payload of `GET /user/{plateform}/{username}`. */
export interface UserResponse {
  readonly displayName?: string;
  readonly id?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and transport failures (default 2). */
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

/** Parameters of `GET /stats/id/{plateform}/{id}`. */
export interface StatsByIdParams {
  readonly plateform: string;
  readonly id: string;
}

/** Parameters of `GET /stats/{plateform}/{username}`. */
export interface StatsByUsernameParams {
  readonly plateform: string;
  readonly username: string;
}

/** Parameters of `GET /user/{plateform}/{username}`. */
export interface UserByUsernameParams {
  readonly plateform: string;
  readonly username: string;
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

type BodyPayload = { readonly kind: "form"; readonly value: Record<string, string> };

interface RequestSpec {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: BodyPayload;
  readonly options?: RequestOptions;
}

const DEFAULT_BASE_URL = "https://skynewz-api-fortnite.herokuapp.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw) || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decodeSuccessBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError(`Malformed JSON response (${status})`, status, text);
  }
}

function decodeErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Typed client for the FORTNITE REST API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: "..." });
 * const status = await client.getCheck();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /check` - Fortnite game status. */
  async getCheck(options: RequestOptions = {}): Promise<CheckResponse> {
    return this.request<CheckResponse>("GET", "/check", { options });
  }

  /** `GET /news` - current Fortnite news blocks. */
  async getNews(options: RequestOptions = {}): Promise<NewsResponse> {
    return this.request<NewsResponse>("GET", "/news", { options });
  }

  /** `POST /oauth/token` - exchange credentials for a bearer token. */
  async getOauthToken(body: OAuthTokenRequest, options: RequestOptions = {}): Promise<OAuthTokenResponse> {
    return this.request<OAuthTokenResponse>("POST", "/oauth/token", {
      body: { kind: "form", value: { email: body.email, password: body.password } },
      options,
    });
  }

  /** `GET /pve/info` - Fortnite PVE info (storm, etc). */
  async getPveInfo(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/pve/info", { options });
  }

  /** `GET /pve/user/{username}` - PVE stats of a given username. */
  async getPveUserByUsername(username: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/pve/user/{username}", {
      pathParams: { username },
      options,
    });
  }

  /** `GET /stats/id/{plateform}/{id}` - stats by player id. */
  async getStatsById(params: StatsByIdParams, options: RequestOptions = {}): Promise<PlayerStats> {
    return this.request<PlayerStats>("GET", "/stats/id/{plateform}/{id}", {
      pathParams: { plateform: params.plateform, id: params.id },
      options,
    });
  }

  /** `GET /stats/{plateform}/{username}` - stats by username. */
  async getStatsByUsername(params: StatsByUsernameParams, options: RequestOptions = {}): Promise<PlayerStats> {
    return this.request<PlayerStats>("GET", "/stats/{plateform}/{username}", {
      pathParams: { plateform: params.plateform, username: params.username },
      options,
    });
  }

  /** `GET /store` - current Fortnite store. */
  async getStore(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/store", { options });
  }

  /** `GET /user/{plateform}/{username}` - user lookup by username. */
  async getUserByUsername(params: UserByUsernameParams, options: RequestOptions = {}): Promise<UserResponse> {
    return this.request<UserResponse>("GET", "/user/{plateform}/{username}", {
      pathParams: { plateform: params.plateform, username: params.username },
      options,
    });
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<T> {
    const url = this.buildUrl(pathTemplate, spec.pathParams, spec.query);
    const options = spec.options ?? {};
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
        if (this.bearerToken !== undefined && this.bearerToken.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.bearerToken}`));
        }
        headers.set("Accept", "application/json");

        let body: string | undefined;
        if (spec.body) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          body = new URLSearchParams(spec.body.value).toString();
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return decodeSuccessBody(text, response.status) as T;
        }

        const errorBody = decodeErrorBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, errorBody);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
