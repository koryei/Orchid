/**
 * Zero-dependency TypeScript SDK for the Google Tag Manager API v2
 * (`apisguru-apis-googleapis.com-tagmanager-v2-openapi`).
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
  { method: "GET", path: "/tagmanager/v2/accounts", operationId: "tagmanager.accounts.list" },
  { method: "GET", path: "/tagmanager/v2/accounts/containers:lookup", operationId: "tagmanager.accounts.containers.lookup" },
  { method: "GET", path: "/tagmanager/v2/{parent}/built_in_variables", operationId: "tagmanager.accounts.containers.workspaces.built_in_variables.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/built_in_variables", operationId: "tagmanager.accounts.containers.workspaces.built_in_variables.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/clients", operationId: "tagmanager.accounts.containers.workspaces.clients.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/clients", operationId: "tagmanager.accounts.containers.workspaces.clients.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/containers", operationId: "tagmanager.accounts.containers.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/containers", operationId: "tagmanager.accounts.containers.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/destinations", operationId: "tagmanager.accounts.containers.destinations.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/destinations:link", operationId: "tagmanager.accounts.containers.destinations.link" },
  { method: "GET", path: "/tagmanager/v2/{parent}/environments", operationId: "tagmanager.accounts.containers.environments.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/environments", operationId: "tagmanager.accounts.containers.environments.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/folders", operationId: "tagmanager.accounts.containers.workspaces.folders.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/folders", operationId: "tagmanager.accounts.containers.workspaces.folders.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/gtag_config", operationId: "tagmanager.accounts.containers.workspaces.gtag_config.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/gtag_config", operationId: "tagmanager.accounts.containers.workspaces.gtag_config.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/tags", operationId: "tagmanager.accounts.containers.workspaces.tags.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/tags", operationId: "tagmanager.accounts.containers.workspaces.tags.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/templates", operationId: "tagmanager.accounts.containers.workspaces.templates.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/templates", operationId: "tagmanager.accounts.containers.workspaces.templates.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/transformations", operationId: "tagmanager.accounts.containers.workspaces.transformations.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/transformations", operationId: "tagmanager.accounts.containers.workspaces.transformations.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/triggers", operationId: "tagmanager.accounts.containers.workspaces.triggers.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/triggers", operationId: "tagmanager.accounts.containers.workspaces.triggers.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/user_permissions", operationId: "tagmanager.accounts.user_permissions.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/user_permissions", operationId: "tagmanager.accounts.user_permissions.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/variables", operationId: "tagmanager.accounts.containers.workspaces.variables.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/variables", operationId: "tagmanager.accounts.containers.workspaces.variables.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/version_headers", operationId: "tagmanager.accounts.containers.version_headers.list" },
  { method: "GET", path: "/tagmanager/v2/{parent}/version_headers:latest", operationId: "tagmanager.accounts.containers.version_headers.latest" },
  { method: "GET", path: "/tagmanager/v2/{parent}/versions:live", operationId: "tagmanager.accounts.containers.versions.live" },
  { method: "GET", path: "/tagmanager/v2/{parent}/workspaces", operationId: "tagmanager.accounts.containers.workspaces.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/workspaces", operationId: "tagmanager.accounts.containers.workspaces.create" },
  { method: "GET", path: "/tagmanager/v2/{parent}/zones", operationId: "tagmanager.accounts.containers.workspaces.zones.list" },
  { method: "POST", path: "/tagmanager/v2/{parent}/zones", operationId: "tagmanager.accounts.containers.workspaces.zones.create" },
  { method: "DELETE", path: "/tagmanager/v2/{path}", operationId: "tagmanager.accounts.user_permissions.delete" },
  { method: "GET", path: "/tagmanager/v2/{path}", operationId: "tagmanager.accounts.user_permissions.get" },
  { method: "PUT", path: "/tagmanager/v2/{path}", operationId: "tagmanager.accounts.user_permissions.update" },
  { method: "POST", path: "/tagmanager/v2/{path}/built_in_variables:revert", operationId: "tagmanager.accounts.containers.workspaces.built_in_variables.revert" },
  { method: "GET", path: "/tagmanager/v2/{path}/status", operationId: "tagmanager.accounts.containers.workspaces.getStatus" },
  { method: "POST", path: "/tagmanager/v2/{path}:combine", operationId: "tagmanager.accounts.containers.combine" },
  { method: "POST", path: "/tagmanager/v2/{path}:create_version", operationId: "tagmanager.accounts.containers.workspaces.create_version" },
  { method: "POST", path: "/tagmanager/v2/{path}:entities", operationId: "tagmanager.accounts.containers.workspaces.folders.entities" },
  { method: "POST", path: "/tagmanager/v2/{path}:move_entities_to_folder", operationId: "tagmanager.accounts.containers.workspaces.folders.move_entities_to_folder" },
  { method: "POST", path: "/tagmanager/v2/{path}:move_tag_id", operationId: "tagmanager.accounts.containers.move_tag_id" },
  { method: "POST", path: "/tagmanager/v2/{path}:publish", operationId: "tagmanager.accounts.containers.versions.publish" },
  { method: "POST", path: "/tagmanager/v2/{path}:quick_preview", operationId: "tagmanager.accounts.containers.workspaces.quick_preview" },
  { method: "POST", path: "/tagmanager/v2/{path}:reauthorize", operationId: "tagmanager.accounts.containers.environments.reauthorize" },
  { method: "POST", path: "/tagmanager/v2/{path}:resolve_conflict", operationId: "tagmanager.accounts.containers.workspaces.resolve_conflict" },
  { method: "POST", path: "/tagmanager/v2/{path}:revert", operationId: "tagmanager.accounts.containers.workspaces.zones.revert" },
  { method: "POST", path: "/tagmanager/v2/{path}:set_latest", operationId: "tagmanager.accounts.containers.versions.set_latest" },
  { method: "GET", path: "/tagmanager/v2/{path}:snippet", operationId: "tagmanager.accounts.containers.snippet" },
  { method: "POST", path: "/tagmanager/v2/{path}:sync", operationId: "tagmanager.accounts.containers.workspaces.sync" },
  { method: "POST", path: "/tagmanager/v2/{path}:undelete", operationId: "tagmanager.accounts.containers.versions.undelete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a query-string list parameter. */
export type QueryListValue = readonly (string | number | boolean)[] | undefined;

/** Path parameters substituted into the operation template. */
export type PathParams = Record<string, string | number>;

/** Query parameters of a single call (Google-style common params included). */
export interface QueryParams {
  [param: string]: QueryValue | readonly (string | number | boolean)[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Arguments accepted by the generic {@link OrchidClient.request} helper. */
export interface CallArgs {
  /** Values for `{placeholder}` segments of the operation path. */
  pathParams?: PathParams;
  /** Query-string parameters (arrays are expanded into repeated keys). */
  query?: QueryParams;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Abort signal for this call only. */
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

const DEFAULT_BASE_URL = "https://tagmanager.googleapis.com/";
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

/** Substitute `{name}` placeholders of a path template. */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const text = String(value);
    if (text.includes("..") || text.includes("\\")) {
      throw new Error(`Illegal path parameter value for ${name}`);
    }
    return text.split("/").map(encodeURIComponent).join("/");
  });
}

/**
 * Typed client for the Google Tag Manager API v2.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GTM_TOKEN });
 * const accounts = await client.call("GET", "/tagmanager/v2/accounts");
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
  buildUrl(path: string, query: QueryParams = {}): URL {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://") || path.includes("\\")) {
      throw new Error("Absolute or backslash paths are not allowed (SSRF blocked)");
    }
    if (path.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new Error("Path traversal segments are not allowed");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Invoke any operation of {@link SDK_ENDPOINTS} by method and path template. */
  async call<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    return this.request<T>(method, expandPath(path, args.pathParams), args);
  }

  /** Low-level request helper; `path` is already expanded. */
  async request<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(path, args.query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(args.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const hasBody = args.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: hasBody ? JSON.stringify(args.body) : undefined,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upperMethod} ${path}`);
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
