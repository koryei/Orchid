/**
 * Zero-dependency TypeScript SDK for the nextAuth API
 * (`apisguru-apis-n-auth.com-2.2-swagger`).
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
  { method: "GET", path: "/apikeys/", operationId: "getApiKeys" },
  { method: "POST", path: "/apikeys/", operationId: "createApiKey" },
  { method: "DELETE", path: "/attributes/", operationId: "deleteGlobalAttributes" },
  { method: "GET", path: "/attributes/", operationId: "getGlobalAttributes" },
  { method: "POST", path: "/attributes/", operationId: "setGlobalAttributes" },
  { method: "PUT", path: "/attributes/", operationId: "updateGlobalAttributes" },
  { method: "DELETE", path: "/attributes/{attributekey}", operationId: "deleteGlobalAttribute" },
  { method: "GET", path: "/servers/", operationId: "getServers" },
  { method: "POST", path: "/servers/", operationId: "createServer" },
  { method: "GET", path: "/servers/{serverid}/", operationId: "getServer" },
  { method: "PUT", path: "/servers/{serverid}/", operationId: "updateServer" },
  { method: "GET", path: "/servers/{serverid}/accounts/", operationId: "getAllAccounts" },
  { method: "DELETE", path: "/servers/{serverid}/accounts/{accountid}/", operationId: "deleteAccount" },
  { method: "GET", path: "/servers/{serverid}/accounts/{accountid}/", operationId: "getAccount" },
  { method: "PUT", path: "/servers/{serverid}/accounts/{accountid}/", operationId: "updateAccount" },
  {
    method: "POST",
    path: "/servers/{serverid}/accounts/{accountid}/provokelogin",
    operationId: "provokeLoginOnAccount",
  },
  { method: "PUT", path: "/servers/{serverid}/accounts/{accountid}/user", operationId: "updateAccountUser" },
  { method: "DELETE", path: "/servers/{serverid}/attributes/", operationId: "deleteServerAttributes" },
  { method: "GET", path: "/servers/{serverid}/attributes/", operationId: "getServerAttributes" },
  { method: "POST", path: "/servers/{serverid}/attributes/", operationId: "setServerAttributes" },
  { method: "PUT", path: "/servers/{serverid}/attributes/", operationId: "updateServerAttributes" },
  {
    method: "DELETE",
    path: "/servers/{serverid}/attributes/{attributekey}",
    operationId: "deleteServerAttribute",
  },
  { method: "GET", path: "/servers/{serverid}/permissions/", operationId: "getAllPermissions" },
  { method: "DELETE", path: "/servers/{serverid}/permissions/{roleid}", operationId: "revokePermissions" },
  { method: "GET", path: "/servers/{serverid}/permissions/{roleid}", operationId: "getPermissions" },
  { method: "POST", path: "/servers/{serverid}/permissions/{roleid}", operationId: "grantPermissions" },
  {
    method: "DELETE",
    path: "/servers/{serverid}/privilegedattributes/",
    operationId: "deleteServerPrivilegedAttributes",
  },
  {
    method: "GET",
    path: "/servers/{serverid}/privilegedattributes/",
    operationId: "getServerPrivilegedAttributes",
  },
  {
    method: "POST",
    path: "/servers/{serverid}/privilegedattributes/",
    operationId: "setServerPrivilegedAttributes",
  },
  {
    method: "PUT",
    path: "/servers/{serverid}/privilegedattributes/",
    operationId: "updateServerPrivilegedAttributes",
  },
  {
    method: "DELETE",
    path: "/servers/{serverid}/privilegedattributes/{attributekey}",
    operationId: "deleteServerPrivilegedAttribute",
  },
  { method: "GET", path: "/servers/{serverid}/sessions/", operationId: "getSession" },
  { method: "GET", path: "/servers/{serverid}/sessions/html/enrol", operationId: "getHtmlEnrol" },
  { method: "GET", path: "/servers/{serverid}/sessions/html/footer", operationId: "getHtmlFooter" },
  { method: "GET", path: "/servers/{serverid}/sessions/html/login", operationId: "getHtmlLogin" },
  { method: "POST", path: "/servers/{serverid}/sessions/logout", operationId: "logout" },
  { method: "POST", path: "/servers/{serverid}/sessions/provokelogin", operationId: "provokeLogin" },
  { method: "GET", path: "/servers/{serverid}/sessions/qr/enrol", operationId: "getQrEnrol" },
  { method: "GET", path: "/servers/{serverid}/sessions/qr/login", operationId: "getQrLogin" },
  { method: "POST", path: "/servers/{serverid}/sessions/registeruser", operationId: "registerUser" },
  { method: "POST", path: "/servers/{serverid}/sessions/transactions", operationId: "createTransaction" },
  {
    method: "GET",
    path: "/servers/{serverid}/transactions/{transactionid}",
    operationId: "getTransactionResult",
  },
  { method: "GET", path: "/servers/{serverid}/users/", operationId: "getUsers" },
  { method: "DELETE", path: "/servers/{serverid}/users/{userid}/", operationId: "deleteUser" },
  {
    method: "DELETE",
    path: "/servers/{serverid}/users/{userid}/accounts",
    operationId: "deleteUserAccounts",
  },
  { method: "GET", path: "/servers/{serverid}/users/{userid}/accounts", operationId: "getUser" },
  {
    method: "DELETE",
    path: "/servers/{serverid}/users/{userid}/attributes/",
    operationId: "deleteUserAttributes",
  },
  {
    method: "GET",
    path: "/servers/{serverid}/users/{userid}/attributes/",
    operationId: "getUserAttributes",
  },
  {
    method: "POST",
    path: "/servers/{serverid}/users/{userid}/attributes/",
    operationId: "setUserAttributes",
  },
  {
    method: "PUT",
    path: "/servers/{serverid}/users/{userid}/attributes/",
    operationId: "updateUserAttributes",
  },
  {
    method: "DELETE",
    path: "/servers/{serverid}/users/{userid}/attributes/{attributekey}",
    operationId: "deleteUserAttribute",
  },
  {
    method: "POST",
    path: "/servers/{serverid}/users/{userid}/provokelogin",
    operationId: "provokeLoginOnUser",
  },
  { method: "GET", path: "/servers/{serverid}/users/{userid}/role/", operationId: "getUserRole" },
  {
    method: "POST",
    path: "/servers/{serverid}/users/{userid}/role/",
    operationId: "getOrCreateUserRole",
  },
  { method: "GET", path: "/servers/{serverid}/vash", operationId: "getServerVash" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** How the response payload is decoded. */
export type ResponseType = "json" | "text" | "binary";

/** Attribute map accepted by every attribute endpoint. */
export type AttributeMap = Record<string, string>;

/** API key entry. */
export interface ApiKey {
  readonly apikey?: string;
  readonly description?: string;
  readonly role?: string;
}

/** `GET /apikeys/` payload. */
export interface ApiKeys {
  readonly apikeys: ApiKey[];
}

/** Account (app instance) entry. */
export interface Account {
  readonly blocked?: boolean;
  readonly clientVersion?: string;
  readonly created?: number;
  readonly description: string;
  readonly id: number;
  readonly lastlogin?: number;
  readonly lastprovoke?: number;
  readonly userid?: string;
}

/** `GET /servers/{serverid}/accounts/` payload. */
export interface Accounts {
  readonly accounts: Account[];
  readonly totalnumber?: number;
}

/** Session info block used inside {@link UserContext}. */
export interface SessionInfo {
  readonly info?: Record<string, unknown>;
  readonly ip?: string;
  readonly logo?: string;
  readonly useragent?: string;
}

/** Context forwarded to the nextAuth app when provoking a login. */
export interface UserContext {
  readonly announceinfo?: SessionInfo;
  readonly sessioninfo?: SessionInfo;
}

/** Session entry for the HTML footer websocket monitoring. */
export interface ServerSession {
  readonly serverid: string;
  readonly sessionid: string;
}

/** `GET /servers/{serverid}/sessions/` payload. */
export interface LoginStatus {
  readonly accountid?: number;
  readonly canprovoke?: boolean;
  readonly hsid?: string;
  readonly loggedin?: boolean;
  readonly loginqrdata?: string;
  readonly pk?: string;
  readonly userid?: string;
}

/** Role/permission assignment. */
export interface Permission {
  readonly acl?: string;
  readonly role?: string;
  readonly server?: string;
}

/** `GET /servers/{serverid}/permissions/` payload. */
export interface Permissions {
  readonly permissions: Permission[];
}

/** Base64 encoded role id. */
export interface Role {
  readonly role?: string;
}

/** Server configuration. */
export interface Server {
  readonly accountCount?: number;
  readonly appandroid?: string;
  readonly appios?: string;
  readonly appname?: string;
  readonly appurl?: string;
  readonly lastLogin?: number;
  readonly logo: string;
  readonly owner?: number;
  readonly pinTimeout: number;
  readonly pinTransTimeout: number;
  readonly pingTime: number;
  readonly serverFlags: string[];
  readonly serverName: string;
  readonly serverid: string;
  readonly serverpk: string;
  readonly siteurl?: string;
  readonly wsurl?: string;
}

/** `GET /servers/` payload. */
export interface Servers {
  readonly servers: Server[];
  readonly totalnumber?: number;
}

/** Transaction awaiting approval. */
export interface Transaction {
  readonly amount?: string;
  readonly benificiary?: string;
  readonly description?: string;
}

/** `POST /servers/{serverid}/sessions/transactions` payload. */
export interface TransactionId {
  readonly tid?: string;
}

/** `GET /servers/{serverid}/transactions/{transactionid}` payload. */
export interface TransactionResult {
  readonly tstatus?: string;
}

/** Aggregated user entry. */
export interface User {
  readonly lastlogin?: number;
  readonly numberaccounts?: number;
  readonly userid: string;
}

/** `GET /servers/{serverid}/users/` payload. */
export interface Users {
  readonly totalnumber?: number;
  readonly users: User[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.nextauth.com`. */
  baseUrl?: string;
  /** API key sent in the `X-apikey` header. */
  apiKey?: string;
  /** Role id to impersonate, sent in the `X-su` header. */
  roleId?: string;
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

/** Per-call options for {@link OrchidClient.call}. */
export interface CallOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  responseType?: ResponseType;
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

const DEFAULT_BASE_URL = "https://api.nextauth.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the nextAuth API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NEXTAUTH_KEY });
 * const servers = await client.getServers();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly roleId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.roleId = options.roleId;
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
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    return url;
  }

  /** Execute one operation against the API. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(fillPath(path, options.pathParams), options.query);
    const responseType = options.responseType ?? "json";
    const hasBody = options.body !== undefined;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("X-apikey", sanitizeHeaderValue(this.apiKey));
        }
        if (this.roleId !== undefined) {
          headers.set("X-su", sanitizeHeaderValue(this.roleId));
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(options.body) : undefined,
          signal: controller.signal,
        });

        if (!response.ok) {
          const text = await response.text();
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(
            `HTTP ${response.status} for ${method} ${path}`,
            response.status,
            this.decode(text, "json", false)
          );
        }

        if (responseType === "binary") {
          return (await response.arrayBuffer()) as T;
        }
        const text = await response.text();
        return this.decode(text, responseType, true) as T;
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

  private decode(text: string, responseType: ResponseType, ok: boolean): unknown {
    if (responseType === "text") {
      return text;
    }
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /apikeys/` */
  getApiKeys<T = ApiKeys>(options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/apikeys/", options);
  }

  /** `POST /apikeys/` */
  createApiKey<T = ApiKey>(description: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("POST", "/apikeys/", { ...options, query: { ...options.query, description } });
  }

  /** `DELETE /attributes/` */
  deleteGlobalAttributes<T = void>(options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/attributes/", options);
  }

  /** `GET /attributes/` */
  getGlobalAttributes<T = string>(options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/attributes/", { ...options, responseType: "text" });
  }

  /** `POST /attributes/` */
  setGlobalAttributes<T = void>(attributes: AttributeMap, options: CallOptions = {}): Promise<T> {
    return this.call<T>("POST", "/attributes/", { ...options, body: attributes });
  }

  /** `PUT /attributes/` */
  updateGlobalAttributes<T = void>(attributes: AttributeMap, options: CallOptions = {}): Promise<T> {
    return this.call<T>("PUT", "/attributes/", { ...options, body: attributes });
  }

  /** `DELETE /attributes/{attributekey}` */
  deleteGlobalAttribute<T = void>(
    attributekey: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("DELETE", "/attributes/{attributekey}", {
      ...options,
      pathParams: { ...options.pathParams, attributekey },
    });
  }

  /** `GET /servers/` */
  getServers<T = Servers>(query: { limit?: number; marker?: number } = {}, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/", { ...options, query: { ...options.query, ...query } });
  }

  /** `POST /servers/` */
  createServer<T = Server>(server: Server, options: CallOptions = {}): Promise<T> {
    return this.call<T>("POST", "/servers/", { ...options, body: server });
  }

  /** `GET /servers/{serverid}/` */
  getServer<T = Server>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
    });
  }

  /** `PUT /servers/{serverid}/` */
  updateServer<T = Server>(serverid: string, server: Server, options: CallOptions = {}): Promise<T> {
    return this.call<T>("PUT", "/servers/{serverid}/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      body: server,
    });
  }

  /** `GET /servers/{serverid}/accounts/` */
  getAllAccounts<T = Accounts>(
    serverid: string,
    query: { filter?: string; limit?: number; marker?: number; sort?: string } = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/accounts/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      query: { ...options.query, ...query },
    });
  }

  /** `DELETE /servers/{serverid}/accounts/{accountid}/` */
  deleteAccount<T = void>(serverid: string, accountid: number, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/accounts/{accountid}/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, accountid },
    });
  }

  /** `GET /servers/{serverid}/accounts/{accountid}/` */
  getAccount<T = Account>(serverid: string, accountid: number, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/accounts/{accountid}/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, accountid },
    });
  }

  /** `PUT /servers/{serverid}/accounts/{accountid}/` */
  updateAccount<T = Account>(
    serverid: string,
    accountid: number,
    blocked: boolean,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("PUT", "/servers/{serverid}/accounts/{accountid}/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, accountid },
      query: { ...options.query, blocked },
    });
  }

  /** `POST /servers/{serverid}/accounts/{accountid}/provokelogin` */
  provokeLoginOnAccount<T = void>(
    serverid: string,
    accountid: number,
    nonce: string,
    context: UserContext = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/accounts/{accountid}/provokelogin", {
      ...options,
      pathParams: { ...options.pathParams, serverid, accountid },
      headers: { ...options.headers, "X-nonce": nonce },
      body: context,
    });
  }

  /** `PUT /servers/{serverid}/accounts/{accountid}/user` */
  updateAccountUser<T = Account>(
    serverid: string,
    accountid: number,
    userid: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("PUT", "/servers/{serverid}/accounts/{accountid}/user", {
      ...options,
      pathParams: { ...options.pathParams, serverid, accountid },
      query: { ...options.query, userid },
    });
  }

  /** `DELETE /servers/{serverid}/attributes/` */
  deleteServerAttributes<T = void>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
    });
  }

  /** `GET /servers/{serverid}/attributes/` */
  getServerAttributes<T = string>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      responseType: "text",
    });
  }

  /** `POST /servers/{serverid}/attributes/` */
  setServerAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      body: attributes,
    });
  }

  /** `PUT /servers/{serverid}/attributes/` */
  updateServerAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("PUT", "/servers/{serverid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      body: attributes,
    });
  }

  /** `DELETE /servers/{serverid}/attributes/{attributekey}` */
  deleteServerAttribute<T = void>(
    serverid: string,
    attributekey: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/attributes/{attributekey}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, attributekey },
    });
  }

  /** `GET /servers/{serverid}/permissions/` */
  getAllPermissions<T = Permissions>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/permissions/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
    });
  }

  /** `DELETE /servers/{serverid}/permissions/{roleid}` */
  revokePermissions<T = void>(serverid: string, roleid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/permissions/{roleid}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, roleid },
    });
  }

  /** `GET /servers/{serverid}/permissions/{roleid}` */
  getPermissions<T = Permissions>(serverid: string, roleid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/permissions/{roleid}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, roleid },
    });
  }

  /** `POST /servers/{serverid}/permissions/{roleid}` */
  grantPermissions<T = void>(
    serverid: string,
    roleid: string,
    permissions: readonly string[],
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/permissions/{roleid}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, roleid },
      body: permissions,
    });
  }

  /** `DELETE /servers/{serverid}/privilegedattributes/` */
  deleteServerPrivilegedAttributes<T = void>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/privilegedattributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
    });
  }

  /** `GET /servers/{serverid}/privilegedattributes/` */
  getServerPrivilegedAttributes<T = string>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/privilegedattributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      responseType: "text",
    });
  }

  /** `POST /servers/{serverid}/privilegedattributes/` */
  setServerPrivilegedAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/privilegedattributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      body: attributes,
    });
  }

  /** `PUT /servers/{serverid}/privilegedattributes/` */
  updateServerPrivilegedAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("PUT", "/servers/{serverid}/privilegedattributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      body: attributes,
    });
  }

  /** `DELETE /servers/{serverid}/privilegedattributes/{attributekey}` */
  deleteServerPrivilegedAttribute<T = void>(
    serverid: string,
    attributekey: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/privilegedattributes/{attributekey}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, attributekey },
    });
  }

  /** `GET /servers/{serverid}/sessions/` */
  getSession<T = LoginStatus>(serverid: string, nonce: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/sessions/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
    });
  }

  /** `GET /servers/{serverid}/sessions/html/enrol` */
  getHtmlEnrol<T = string>(
    serverid: string,
    nonce: string,
    query: { name?: string; userid?: string } = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/sessions/html/enrol", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      query: { ...options.query, ...query },
      responseType: "text",
    });
  }

  /** `GET /servers/{serverid}/sessions/html/footer` */
  getHtmlFooter<T = string>(
    serverid: string,
    nonce: string,
    body: { sessions?: readonly ServerSession[] } = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/sessions/html/footer", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      body,
      responseType: "text",
    });
  }

  /** `GET /servers/{serverid}/sessions/html/login` */
  getHtmlLogin<T = string>(
    serverid: string,
    nonce: string,
    context: UserContext = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/sessions/html/login", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      body: context,
      responseType: "text",
    });
  }

  /** `POST /servers/{serverid}/sessions/logout` */
  logout<T = void>(serverid: string, nonce: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/sessions/logout", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
    });
  }

  /** `POST /servers/{serverid}/sessions/provokelogin` */
  provokeLogin<T = void>(
    serverid: string,
    nonce: string,
    context: UserContext = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/sessions/provokelogin", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      body: context,
    });
  }

  /** `GET /servers/{serverid}/sessions/qr/enrol` */
  getQrEnrol<T = ArrayBuffer>(
    serverid: string,
    nonce: string,
    query: { name: string; userid?: string; img?: string; s?: number },
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/sessions/qr/enrol", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      query: { ...options.query, ...query },
      responseType: "binary",
    });
  }

  /** `GET /servers/{serverid}/sessions/qr/login` */
  getQrLogin<T = ArrayBuffer>(
    serverid: string,
    nonce: string,
    query: { img?: string; s?: number } = {},
    context: UserContext = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/sessions/qr/login", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      query: { ...options.query, ...query },
      body: context,
      responseType: "binary",
    });
  }

  /** `POST /servers/{serverid}/sessions/registeruser` */
  registerUser<T = void>(
    serverid: string,
    nonce: string,
    userid: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/sessions/registeruser", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      query: { ...options.query, userid },
    });
  }

  /** `POST /servers/{serverid}/sessions/transactions` */
  createTransaction<T = TransactionId>(
    serverid: string,
    nonce: string,
    transaction: Transaction,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/sessions/transactions", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      headers: { ...options.headers, "X-nonce": nonce },
      body: transaction,
    });
  }

  /** `GET /servers/{serverid}/transactions/{transactionid}` */
  getTransactionResult<T = TransactionResult>(
    serverid: string,
    transactionid: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/transactions/{transactionid}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, transactionid },
    });
  }

  /** `GET /servers/{serverid}/users/` */
  getUsers<T = Users>(
    serverid: string,
    query: { filter?: string; search?: string; limit?: number; marker?: number; sort?: string } = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/users/", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      query: { ...options.query, ...query },
    });
  }

  /** `DELETE /servers/{serverid}/users/{userid}/` */
  deleteUser<T = void>(serverid: string, userid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/users/{userid}/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
    });
  }

  /** `DELETE /servers/{serverid}/users/{userid}/accounts` */
  deleteUserAccounts<T = void>(serverid: string, userid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/users/{userid}/accounts", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
    });
  }

  /** `GET /servers/{serverid}/users/{userid}/accounts` */
  getUser<T = Accounts>(
    serverid: string,
    userid: string,
    query: { limit?: number; marker?: number; sort?: string } = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/users/{userid}/accounts", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
      query: { ...options.query, ...query },
    });
  }

  /** `DELETE /servers/{serverid}/users/{userid}/attributes/` */
  deleteUserAttributes<T = void>(serverid: string, userid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/users/{userid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
    });
  }

  /** `GET /servers/{serverid}/users/{userid}/attributes/` */
  getUserAttributes<T = string>(serverid: string, userid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/users/{userid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
      responseType: "text",
    });
  }

  /** `POST /servers/{serverid}/users/{userid}/attributes/` */
  setUserAttributes<T = void>(
    serverid: string,
    userid: string,
    attributes: AttributeMap,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/users/{userid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
      body: attributes,
    });
  }

  /** `PUT /servers/{serverid}/users/{userid}/attributes/` */
  updateUserAttributes<T = void>(
    serverid: string,
    userid: string,
    attributes: AttributeMap,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("PUT", "/servers/{serverid}/users/{userid}/attributes/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
      body: attributes,
    });
  }

  /** `DELETE /servers/{serverid}/users/{userid}/attributes/{attributekey}` */
  deleteUserAttribute<T = void>(
    serverid: string,
    userid: string,
    attributekey: string,
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("DELETE", "/servers/{serverid}/users/{userid}/attributes/{attributekey}", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid, attributekey },
    });
  }

  /** `POST /servers/{serverid}/users/{userid}/provokelogin` */
  provokeLoginOnUser<T = void>(
    serverid: string,
    userid: string,
    nonce: string,
    context: UserContext = {},
    options: CallOptions = {}
  ): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/users/{userid}/provokelogin", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
      headers: { ...options.headers, "X-nonce": nonce },
      body: context,
    });
  }

  /** `GET /servers/{serverid}/users/{userid}/role/` */
  getUserRole<T = Role>(serverid: string, userid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/users/{userid}/role/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
    });
  }

  /** `POST /servers/{serverid}/users/{userid}/role/` */
  getOrCreateUserRole<T = Role>(serverid: string, userid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("POST", "/servers/{serverid}/users/{userid}/role/", {
      ...options,
      pathParams: { ...options.pathParams, serverid, userid },
    });
  }

  /** `GET /servers/{serverid}/vash` */
  getServerVash<T = ArrayBuffer>(serverid: string, options: CallOptions = {}): Promise<T> {
    return this.call<T>("GET", "/servers/{serverid}/vash", {
      ...options,
      pathParams: { ...options.pathParams, serverid },
      responseType: "binary",
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
