/**
 * Zero-dependency TypeScript SDK for the OpenAPI space API
 * (`apisguru-apis-openapi.space-1.0.0-swagger`).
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
  { method: "GET", path: "/apis", operationId: "search_apis" },
  { method: "GET", path: "/apis/{owner}", operationId: "get_owner_apis" },
  { method: "DELETE", path: "/apis/{owner}/{api}", operationId: "delete_api" },
  { method: "GET", path: "/apis/{owner}/{api}", operationId: "get_api_versions" },
  { method: "POST", path: "/apis/{owner}/{api}", operationId: "save_definition" },
  { method: "DELETE", path: "/apis/{owner}/{api}/{version}", operationId: "delete_api_version" },
  { method: "POST", path: "/apis/{owner}/{api}/{version}", operationId: "publish_api_version" },
  {
    method: "GET",
    path: "/apis/{owner}/{api}/{version}/swagger.json",
    operationId: "get_json_definition",
  },
  {
    method: "GET",
    path: "/apis/{owner}/{api}/{version}/swagger.yaml",
    operationId: "get_yaml_definition",
  },
  { method: "POST", path: "/auth/login", operationId: "login" },
  { method: "POST", path: "/auth/login/apinf", operationId: "login_apinf" },
  { method: "POST", path: "/auth/login/apinf_token", operationId: "login_apinf_token" },
  { method: "POST", path: "/auth/logout", operationId: "logout" },
  { method: "POST", path: "/auth/ping", operationId: "ping" },
  { method: "POST", path: "/auth/register", operationId: "register" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sort criteria accepted by the API listing operations. */
export type SortField = "NAME" | "UPDATED" | "CREATED" | "OWNER";

/** Sort order accepted by the API listing operations. */
export type SortOrder = "ASC" | "DESC";

/** API metadata as returned by the space API. */
export interface ApiMeta {
  created?: string;
  description?: string;
  modified?: string;
  name?: string;
  owner?: string;
  swagger?: Record<string, unknown>;
  url?: string;
  versions?: unknown[];
}

/** A list of API metadata entries. */
export type ApiMetaList = ApiMeta[];

/** Username/password pair. */
export interface Credentials {
  username: string;
  password: string;
}

/** Token returned after a successful login or registration. */
export interface LoginToken {
  token?: string;
  username?: string;
}

/** Registration payload (credentials plus email). */
export interface Registration extends Credentials {
  email: string;
}

/** Shared listing options for the API meta endpoints. */
export interface ListingParams {
  sort?: SortField;
  order?: SortOrder;
}

/** Options for `GET /apis`. */
export interface SearchApisParams extends ListingParams {
  query?: string;
  limit?: number;
  offset?: number;
}

/** Options for `POST /apis/{owner}/{api}`. */
export interface SaveDefinitionParams {
  private?: boolean;
  force?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Auth token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://openapi.space/api/v1";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = Object.prototype.hasOwnProperty.call(params, key) ? params[key] : undefined;
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestInit_ {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  text?: boolean;
  signal?: AbortSignal;
}

/**
 * Typed client for the OpenAPI space API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.TOKEN });
 * const apis = await client.searchApis({ limit: 5 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /apis` — list APIs in API meta list format. */
  searchApis(params: SearchApisParams = {}, options: RequestOptions = {}): Promise<ApiMetaList> {
    return this.request<ApiMetaList>("GET", "/apis", {
      query: {
        query: params.query,
        limit: params.limit,
        offset: params.offset,
        sort: params.sort,
        order: params.order,
      },
      signal: options.signal,
    });
  }

  /** `GET /apis/{owner}` — list every API belonging to an owner. */
  getOwnerApis(
    owner: string,
    params: ListingParams = {},
    options: RequestOptions = {}
  ): Promise<ApiMetaList> {
    return this.request<ApiMetaList>("GET", "/apis/{owner}", {
      path: { owner },
      query: { sort: params.sort, order: params.order },
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{owner}/{api}` — delete an API. */
  deleteApi(owner: string, api: string, options: RequestOptions = {}): Promise<ApiMetaList> {
    return this.request<ApiMetaList>("DELETE", "/apis/{owner}/{api}", {
      path: { owner, api },
      signal: options.signal,
    });
  }

  /** `GET /apis/{owner}/{api}` — list every version of an API. */
  getApiVersions(owner: string, api: string, options: RequestOptions = {}): Promise<ApiMetaList> {
    return this.request<ApiMetaList>("GET", "/apis/{owner}/{api}", {
      path: { owner, api },
      signal: options.signal,
    });
  }

  /** `POST /apis/{owner}/{api}` — save a Swagger definition. */
  saveDefinition(
    owner: string,
    api: string,
    definition: Record<string, unknown>,
    params: SaveDefinitionParams = {},
    options: RequestOptions = {}
  ): Promise<ApiMeta> {
    return this.request<ApiMeta>("POST", "/apis/{owner}/{api}", {
      path: { owner, api },
      query: { private: params.private, force: params.force },
      body: definition,
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{owner}/{api}/{version}` — delete one API version. */
  deleteApiVersion(
    owner: string,
    api: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<ApiMeta> {
    return this.request<ApiMeta>("DELETE", "/apis/{owner}/{api}/{version}", {
      path: { owner, api, version },
      signal: options.signal,
    });
  }

  /** `POST /apis/{owner}/{api}/{version}` — publish one API version. */
  publishApiVersion(
    owner: string,
    api: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", "/apis/{owner}/{api}/{version}", {
      path: { owner, api, version },
      signal: options.signal,
    });
  }

  /** `GET /apis/{owner}/{api}/{version}/swagger.json` — JSON Swagger definition. */
  getJsonDefinition(
    owner: string,
    api: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      "/apis/{owner}/{api}/{version}/swagger.json",
      { path: { owner, api, version }, signal: options.signal }
    );
  }

  /** `GET /apis/{owner}/{api}/{version}/swagger.yaml` — YAML Swagger definition. */
  getYamlDefinition(
    owner: string,
    api: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>("GET", "/apis/{owner}/{api}/{version}/swagger.yaml", {
      path: { owner, api, version },
      text: true,
      signal: options.signal,
    });
  }

  /** `POST /auth/login` — log in with a username and password. */
  login(credentials: Credentials, options: RequestOptions = {}): Promise<LoginToken> {
    return this.request<LoginToken>("POST", "/auth/login", {
      body: credentials,
      signal: options.signal,
    });
  }

  /** `POST /auth/login/apinf` — log in with an APInf account. */
  loginApinf(username: string, password: string, options: RequestOptions = {}): Promise<LoginToken> {
    return this.request<LoginToken>("POST", "/auth/login/apinf", {
      body: { username, password },
      signal: options.signal,
    });
  }

  /** `POST /auth/login/apinf_token` — log in with an APInf token. */
  loginApinfToken(
    userId: string,
    authToken: string,
    options: RequestOptions = {}
  ): Promise<LoginToken> {
    return this.request<LoginToken>("POST", "/auth/login/apinf_token", {
      body: { user_id: userId, auth_token: authToken },
      signal: options.signal,
    });
  }

  /** `POST /auth/logout` — log out. */
  logout(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", "/auth/logout", { signal: options.signal });
  }

  /** `POST /auth/ping` — check whether the caller is authenticated. */
  ping(options: RequestOptions = {}): Promise<Registration> {
    return this.request<Registration>("POST", "/auth/ping", { signal: options.signal });
  }

  /** `POST /auth/register` — register a new user. */
  register(registration: Registration, options: RequestOptions = {}): Promise<LoginToken> {
    return this.request<LoginToken>("POST", "/auth/register", {
      body: registration,
      signal: options.signal,
    });
  }

  private request<T>(method: string, template: string, init: RequestInit_): Promise<T> {
    const path = fillPath(template, init.path ?? {});
    const url = this.buildUrl(path, init.query);
    return this.send<T>(method, path, url, init);
  }

  private async send<T>(
    method: string,
    path: string,
    url: URL,
    init: RequestInit_
  ): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", init.text ? "text/vnd.yaml, application/json" : "application/json");
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(this.token));
        }
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();

        if (response.ok) {
          if (init.text) {
            return text as T;
          }
          return this.parse<T>(text);
        }
        const parsed = this.parseError(text);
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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private parse<T>(text: string): T {
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  private parseError(text: string): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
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
