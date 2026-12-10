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

/**
 * Compact route table: `<METHOD> <path> <operationId> [arg-tokens]` per line.
 *
 * Arg tokens describe the positional arguments after the path parameters:
 * `Q` merged query object, `q<key>` single query parameter, `B` JSON body,
 * `N` `X-nonce` header, `T` text response, `I` binary response. The optional
 * trailing call options are always accepted last.
 */
const ENDPOINT_TABLE = `GET /apikeys/ getApiKeys
POST /apikeys/ createApiKey qdescription
DELETE /attributes/ deleteGlobalAttributes
GET /attributes/ getGlobalAttributes T
POST /attributes/ setGlobalAttributes B
PUT /attributes/ updateGlobalAttributes B
DELETE /attributes/{attributekey} deleteGlobalAttribute
GET /servers/ getServers Q
POST /servers/ createServer B
GET /servers/{serverid}/ getServer
PUT /servers/{serverid}/ updateServer B
GET /servers/{serverid}/accounts/ getAllAccounts Q
DELETE /servers/{serverid}/accounts/{accountid}/ deleteAccount
GET /servers/{serverid}/accounts/{accountid}/ getAccount
PUT /servers/{serverid}/accounts/{accountid}/ updateAccount qblocked
POST /servers/{serverid}/accounts/{accountid}/provokelogin provokeLoginOnAccount NB
PUT /servers/{serverid}/accounts/{accountid}/user updateAccountUser quserid
DELETE /servers/{serverid}/attributes/ deleteServerAttributes
GET /servers/{serverid}/attributes/ getServerAttributes T
POST /servers/{serverid}/attributes/ setServerAttributes B
PUT /servers/{serverid}/attributes/ updateServerAttributes B
DELETE /servers/{serverid}/attributes/{attributekey} deleteServerAttribute
GET /servers/{serverid}/permissions/ getAllPermissions
DELETE /servers/{serverid}/permissions/{roleid} revokePermissions
GET /servers/{serverid}/permissions/{roleid} getPermissions
POST /servers/{serverid}/permissions/{roleid} grantPermissions B
DELETE /servers/{serverid}/privilegedattributes/ deleteServerPrivilegedAttributes
GET /servers/{serverid}/privilegedattributes/ getServerPrivilegedAttributes T
POST /servers/{serverid}/privilegedattributes/ setServerPrivilegedAttributes B
PUT /servers/{serverid}/privilegedattributes/ updateServerPrivilegedAttributes B
DELETE /servers/{serverid}/privilegedattributes/{attributekey} deleteServerPrivilegedAttribute
GET /servers/{serverid}/sessions/ getSession N
GET /servers/{serverid}/sessions/html/enrol getHtmlEnrol NQT
GET /servers/{serverid}/sessions/html/footer getHtmlFooter NBT
GET /servers/{serverid}/sessions/html/login getHtmlLogin NBT
POST /servers/{serverid}/sessions/logout logout N
POST /servers/{serverid}/sessions/provokelogin provokeLogin NB
GET /servers/{serverid}/sessions/qr/enrol getQrEnrol NQI
GET /servers/{serverid}/sessions/qr/login getQrLogin NQBI
POST /servers/{serverid}/sessions/registeruser registerUser Nquserid
POST /servers/{serverid}/sessions/transactions createTransaction NB
GET /servers/{serverid}/transactions/{transactionid} getTransactionResult
GET /servers/{serverid}/users/ getUsers Q
DELETE /servers/{serverid}/users/{userid}/ deleteUser
DELETE /servers/{serverid}/users/{userid}/accounts deleteUserAccounts
GET /servers/{serverid}/users/{userid}/accounts getUser Q
DELETE /servers/{serverid}/users/{userid}/attributes/ deleteUserAttributes
GET /servers/{serverid}/users/{userid}/attributes/ getUserAttributes T
POST /servers/{serverid}/users/{userid}/attributes/ setUserAttributes B
PUT /servers/{serverid}/users/{userid}/attributes/ updateUserAttributes B
DELETE /servers/{serverid}/users/{userid}/attributes/{attributekey} deleteUserAttribute
POST /servers/{serverid}/users/{userid}/provokelogin provokeLoginOnUser NB
GET /servers/{serverid}/users/{userid}/role/ getUserRole
POST /servers/{serverid}/users/{userid}/role/ getOrCreateUserRole
GET /servers/{serverid}/vash getServerVash I`;

const ROUTES = ENDPOINT_TABLE.split("\n");

function routeParts(line: string): { method: string; path: string; operationId: string; tokens: string } {
  const parts = line.split(" ");
  return {
    method: parts[0] as string,
    path: parts[1] as string,
    operationId: parts[2] as string,
    tokens: parts[3] ?? "",
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((line) => {
  const { method, path, operationId } = routeParts(line);
  return { method, path, operationId };
});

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

const RETRYABLE = [429, 502, 503, 504];
const UNSAFE = ["__proto__", "constructor", "prototype"];

function clean(value: string): string {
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

/** Merge call options: `extra` wins, path params, headers and query are combined. */
function merge(options: CallOptions, extra: CallOptions, pathParams?: Record<string, string | number>): CallOptions {
  return {
    ...options,
    ...extra,
    pathParams: { ...options.pathParams, ...pathParams },
    headers: extra.headers ? { ...options.headers, ...extra.headers } : options.headers,
    query: extra.query ? { ...options.query, ...extra.query } : options.query,
  };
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
    this.baseUrl = options.baseUrl ?? "https://api.nextauth.com";
    this.apiKey = options.apiKey;
    this.roleId = options.roleId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15000;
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
      if (UNSAFE.includes(key)) {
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
          headers.set(key, clean(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, clean(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("X-apikey", clean(this.apiKey));
        }
        if (this.roleId !== undefined) {
          headers.set("X-su", clean(this.roleId));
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
          if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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
}

/**
 * Typed operation methods, generated at runtime from {@link ENDPOINT_TABLE}
 * and declared here so the public surface stays fully typed and documented.
 */
export interface OrchidClient {
  /** `GET /apikeys/` */
  getApiKeys<T = ApiKeys>(options?: CallOptions): Promise<T>;
  /** `POST /apikeys/` */
  createApiKey<T = ApiKey>(description: string, options?: CallOptions): Promise<T>;
  /** `DELETE /attributes/` */
  deleteGlobalAttributes<T = void>(options?: CallOptions): Promise<T>;
  /** `GET /attributes/` */
  getGlobalAttributes<T = string>(options?: CallOptions): Promise<T>;
  /** `POST /attributes/` */
  setGlobalAttributes<T = void>(attributes: AttributeMap, options?: CallOptions): Promise<T>;
  /** `PUT /attributes/` */
  updateGlobalAttributes<T = void>(attributes: AttributeMap, options?: CallOptions): Promise<T>;
  /** `DELETE /attributes/{attributekey}` */
  deleteGlobalAttribute<T = void>(attributekey: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/` */
  getServers<T = Servers>(
    query?: { limit?: number; marker?: number },
    options?: CallOptions
  ): Promise<T>;
  /** `POST /servers/` */
  createServer<T = Server>(server: Server, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/` */
  getServer<T = Server>(serverid: string, options?: CallOptions): Promise<T>;
  /** `PUT /servers/{serverid}/` */
  updateServer<T = Server>(serverid: string, server: Server, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/accounts/` */
  getAllAccounts<T = Accounts>(
    serverid: string,
    query?: { filter?: string; limit?: number; marker?: number; sort?: string },
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/accounts/{accountid}/` */
  deleteAccount<T = void>(serverid: string, accountid: number, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/accounts/{accountid}/` */
  getAccount<T = Account>(serverid: string, accountid: number, options?: CallOptions): Promise<T>;
  /** `PUT /servers/{serverid}/accounts/{accountid}/` */
  updateAccount<T = Account>(
    serverid: string,
    accountid: number,
    blocked: boolean,
    options?: CallOptions
  ): Promise<T>;
  /** `POST /servers/{serverid}/accounts/{accountid}/provokelogin` */
  provokeLoginOnAccount<T = void>(
    serverid: string,
    accountid: number,
    nonce: string,
    context?: UserContext,
    options?: CallOptions
  ): Promise<T>;
  /** `PUT /servers/{serverid}/accounts/{accountid}/user` */
  updateAccountUser<T = Account>(
    serverid: string,
    accountid: number,
    userid: string,
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/attributes/` */
  deleteServerAttributes<T = void>(serverid: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/attributes/` */
  getServerAttributes<T = string>(serverid: string, options?: CallOptions): Promise<T>;
  /** `POST /servers/{serverid}/attributes/` */
  setServerAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options?: CallOptions
  ): Promise<T>;
  /** `PUT /servers/{serverid}/attributes/` */
  updateServerAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/attributes/{attributekey}` */
  deleteServerAttribute<T = void>(
    serverid: string,
    attributekey: string,
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/permissions/` */
  getAllPermissions<T = Permissions>(serverid: string, options?: CallOptions): Promise<T>;
  /** `DELETE /servers/{serverid}/permissions/{roleid}` */
  revokePermissions<T = void>(serverid: string, roleid: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/permissions/{roleid}` */
  getPermissions<T = Permissions>(serverid: string, roleid: string, options?: CallOptions): Promise<T>;
  /** `POST /servers/{serverid}/permissions/{roleid}` */
  grantPermissions<T = void>(
    serverid: string,
    roleid: string,
    permissions: readonly string[],
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/privilegedattributes/` */
  deleteServerPrivilegedAttributes<T = void>(serverid: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/privilegedattributes/` */
  getServerPrivilegedAttributes<T = string>(serverid: string, options?: CallOptions): Promise<T>;
  /** `POST /servers/{serverid}/privilegedattributes/` */
  setServerPrivilegedAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options?: CallOptions
  ): Promise<T>;
  /** `PUT /servers/{serverid}/privilegedattributes/` */
  updateServerPrivilegedAttributes<T = void>(
    serverid: string,
    attributes: AttributeMap,
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/privilegedattributes/{attributekey}` */
  deleteServerPrivilegedAttribute<T = void>(
    serverid: string,
    attributekey: string,
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/sessions/` */
  getSession<T = LoginStatus>(serverid: string, nonce: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/sessions/html/enrol` */
  getHtmlEnrol<T = string>(
    serverid: string,
    nonce: string,
    query?: { name?: string; userid?: string },
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/sessions/html/footer` */
  getHtmlFooter<T = string>(
    serverid: string,
    nonce: string,
    body?: { sessions?: readonly ServerSession[] },
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/sessions/html/login` */
  getHtmlLogin<T = string>(
    serverid: string,
    nonce: string,
    context?: UserContext,
    options?: CallOptions
  ): Promise<T>;
  /** `POST /servers/{serverid}/sessions/logout` */
  logout<T = void>(serverid: string, nonce: string, options?: CallOptions): Promise<T>;
  /** `POST /servers/{serverid}/sessions/provokelogin` */
  provokeLogin<T = void>(
    serverid: string,
    nonce: string,
    context?: UserContext,
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/sessions/qr/enrol` */
  getQrEnrol<T = ArrayBuffer>(
    serverid: string,
    nonce: string,
    query: { name: string; userid?: string; img?: string; s?: number },
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/sessions/qr/login` */
  getQrLogin<T = ArrayBuffer>(
    serverid: string,
    nonce: string,
    query?: { img?: string; s?: number },
    context?: UserContext,
    options?: CallOptions
  ): Promise<T>;
  /** `POST /servers/{serverid}/sessions/registeruser` */
  registerUser<T = void>(
    serverid: string,
    nonce: string,
    userid: string,
    options?: CallOptions
  ): Promise<T>;
  /** `POST /servers/{serverid}/sessions/transactions` */
  createTransaction<T = TransactionId>(
    serverid: string,
    nonce: string,
    transaction: Transaction,
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/transactions/{transactionid}` */
  getTransactionResult<T = TransactionResult>(
    serverid: string,
    transactionid: string,
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/users/` */
  getUsers<T = Users>(
    serverid: string,
    query?: { filter?: string; search?: string; limit?: number; marker?: number; sort?: string },
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/users/{userid}/` */
  deleteUser<T = void>(serverid: string, userid: string, options?: CallOptions): Promise<T>;
  /** `DELETE /servers/{serverid}/users/{userid}/accounts` */
  deleteUserAccounts<T = void>(serverid: string, userid: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/users/{userid}/accounts` */
  getUser<T = Accounts>(
    serverid: string,
    userid: string,
    query?: { limit?: number; marker?: number; sort?: string },
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/users/{userid}/attributes/` */
  deleteUserAttributes<T = void>(serverid: string, userid: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/users/{userid}/attributes/` */
  getUserAttributes<T = string>(serverid: string, userid: string, options?: CallOptions): Promise<T>;
  /** `POST /servers/{serverid}/users/{userid}/attributes/` */
  setUserAttributes<T = void>(
    serverid: string,
    userid: string,
    attributes: AttributeMap,
    options?: CallOptions
  ): Promise<T>;
  /** `PUT /servers/{serverid}/users/{userid}/attributes/` */
  updateUserAttributes<T = void>(
    serverid: string,
    userid: string,
    attributes: AttributeMap,
    options?: CallOptions
  ): Promise<T>;
  /** `DELETE /servers/{serverid}/users/{userid}/attributes/{attributekey}` */
  deleteUserAttribute<T = void>(
    serverid: string,
    userid: string,
    attributekey: string,
    options?: CallOptions
  ): Promise<T>;
  /** `POST /servers/{serverid}/users/{userid}/provokelogin` */
  provokeLoginOnUser<T = void>(
    serverid: string,
    userid: string,
    nonce: string,
    context?: UserContext,
    options?: CallOptions
  ): Promise<T>;
  /** `GET /servers/{serverid}/users/{userid}/role/` */
  getUserRole<T = Role>(serverid: string, userid: string, options?: CallOptions): Promise<T>;
  /** `POST /servers/{serverid}/users/{userid}/role/` */
  getOrCreateUserRole<T = Role>(serverid: string, userid: string, options?: CallOptions): Promise<T>;
  /** `GET /servers/{serverid}/vash` */
  getServerVash<T = ArrayBuffer>(serverid: string, options?: CallOptions): Promise<T>;
}

/** Build one operation method from its route-table entry. */
function buildMethod(
  method: string,
  path: string,
  tokens: string
): (this: OrchidClient, ...args: unknown[]) => Promise<unknown> {
  const names = [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1] as string);
  const flags = tokens.match(/[A-Z]|q\w+/g) ?? [];
  const consumed = flags.filter((flag) => flag !== "T" && flag !== "I").length;
  const fixed = names.length + consumed;

  return function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const options = (args.length > fixed ? args.pop() : {}) as CallOptions;
    const pathParams: Record<string, string | number> = {};
    for (const name of names) {
      pathParams[name] = args.shift() as string;
    }
    const extra: CallOptions = {};
    for (const flag of flags) {
      if (flag === "T" || flag === "I") {
        extra.responseType = flag === "T" ? "text" : "binary";
        continue;
      }
      const value = args.shift();
      if (flag === "B") {
        extra.body = value ?? {};
      } else if (flag === "N") {
        extra.headers = { "X-nonce": value as string };
      } else if (flag === "Q") {
        extra.query = value as Record<string, QueryValue>;
      } else {
        extra.query = { ...extra.query, [flag.slice(1)]: value as QueryValue };
      }
    }
    return this.call(method, path, merge(options, extra, pathParams));
  };
}

const prototype = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const line of ROUTES) {
  const { method, path, operationId, tokens } = routeParts(line);
  prototype[operationId] = buildMethod(method, path, tokens);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
