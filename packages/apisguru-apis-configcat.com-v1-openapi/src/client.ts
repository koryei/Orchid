/**
 * Zero-dependency TypeScript SDK for the ConfigCat Public Management API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation is one row of the route table in `./routes`; the typed
 * client methods and {@link SDK_ENDPOINTS} are generated from those rows.
 */
import { BODY, MAYBE_BODY, METHODS, PARAM, QUERY, ROUTES, SDKKEY } from "./routes";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Short aliases for the shapes used across the SDK. */
type Rec = Record<string, unknown>;
type PathParams = Record<string, string | number | boolean>;
type QueryParams = Record<string, string | number | boolean | undefined>;

/** Per-request options accepted by {@link ConfigCatClient.request}. */
export interface RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  headers?: Record<string, string>;
  body?: BodyInit | unknown;
}

/** Configuration for {@link ConfigCatClient}. */
export interface ConfigCatClientOptions {
  /** API root, defaults to `https://api.configcat.com`. */
  baseUrl?: string;
  /** Basic-auth user name (Public API credential id). */
  username?: string;
  /** Basic-auth password (Public API credential secret). */
  password?: string;
  /** Async basic-auth supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<{ username: string; password: string } | undefined>
    | { username: string; password: string }
    | undefined;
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

/** Error thrown for any non-2xx response or transport failure. */
export class ConfigCatApiError extends Error {
  declare readonly status: number;
  declare readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ConfigCatApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = "429 502 503 504";
const CRLF = /[\r\n]/;
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function retryable(status: number): boolean {
  return RETRYABLE.includes(String(status));
}

function guard(value: string): string {
  if (CRLF.test(value)) throw new Error("Refusing to send a header value containing CR or LF");
  return value;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = pathTemplate.replace(PARAM, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
    const raw = String(value);
    if (raw.length === 0) throw new Error("Path parameter must not be empty");
    if (CRLF.test(raw)) throw new Error("Path parameter must not contain CR or LF");
    if (/[/\\%]|\.\./.test(raw)) throw new Error(`Unsafe path parameter: ${raw}`);
    return encodeURIComponent(raw);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${relative.startsWith("/") ? relative : `/${relative}`}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += B64.charAt(b0 >> 2) + B64.charAt(((b0 & 3) << 4) | ((b1 ?? 0) >> 4));
    out += b1 === undefined ? "=" : B64.charAt(((b1 & 15) << 2) | ((b2 ?? 0) >> 6));
    out += b2 === undefined ? "=" : B64.charAt(b2 & 63);
  }
  return out;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the ConfigCat Public Management API v1. */
export class ConfigCatClient {
  declare readonly baseUrl: string;
  declare private readonly options: ConfigCatClientOptions;
  declare private readonly fetchFn: typeof globalThis.fetch;
  declare private readonly maxRetries: number;
  declare private readonly baseDelayMs: number;
  declare private readonly timeoutMs: number;

  constructor(options: ConfigCatClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.configcat.com";
    this.options = options;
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
        return await this.send<T>(method, url, opts);
      } catch (err) {
        const canRetry = err instanceof ConfigCatApiError ? retryable(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !canRetry) throw err;
        const hinted =
          err instanceof ConfigCatApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async send<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers(this.options.headers);
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(key, guard(value));
    const supplied =
      this.options.username !== undefined && this.options.password !== undefined
        ? { username: this.options.username, password: this.options.password }
        : await this.options.getCredentials?.();
    if (supplied) {
      headers.set("Authorization", guard(`Basic ${base64(`${supplied.username}:${supplied.password}`)}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const error = new ConfigCatApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (retryable(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Options accepted by the operations that take a change reason. */
type Reason = { reason?: string };
/** Options accepted by the operations that take an SDK key header. */
type SdkKey = { sdkKey?: string };
type ReasonAndSdkKey = Reason & SdkKey;
type OrgAuditQuery = {
  productId?: string;
  configId?: string;
  environmentId?: string;
  auditLogType?: string;
  fromUtcDateTime?: string;
  toUtcDateTime?: string;
};
type ProductAuditQuery = {
  configId?: string;
  environmentId?: string;
  auditLogType?: string;
  fromUtcDateTime?: string;
  toUtcDateTime?: string;
};

/**
 * Typed surface of every generated operation. The implementations are built
 * from the route table, so this declaration is the single typed contract.
 */
export interface ConfigCatClient {
  uploadCodeReferences(body: Rec): Promise<void>;
  deleteCodeReferenceReports(body: Rec): Promise<void>;
  deleteConfig(configId: string): Promise<void>;
  getConfig(configId: string): Promise<Rec>;
  updateConfig(configId: string, body: Rec): Promise<Rec>;
  getDeletedSettings(configId: string): Promise<unknown[]>;
  getSdkKeys(configId: string, environmentId: string): Promise<Rec>;
  getSettingValues(configId: string, environmentId: string): Promise<Rec>;
  postSettingValues(configId: string, environmentId: string, body: Rec, query?: Reason): Promise<Rec>;
  getSettings(configId: string): Promise<unknown[]>;
  createSetting(configId: string, body: Rec): Promise<Rec>;
  deleteEnvironment(environmentId: string): Promise<void>;
  getEnvironment(environmentId: string): Promise<Rec>;
  updateEnvironment(environmentId: string, body: Rec): Promise<Rec>;
  deleteIntegrationLink(
    environmentId: string,
    settingId: number,
    integrationLinkType: string,
    key: string
  ): Promise<Rec>;
  addOrUpdateIntegrationLink(
    environmentId: string,
    settingId: number,
    integrationLinkType: string,
    key: string,
    body?: Rec
  ): Promise<Rec>;
  getSettingValue(environmentId: string, settingId: number): Promise<Rec>;
  updateSettingValue(environmentId: string, settingId: number, body: unknown[], query?: Reason): Promise<Rec>;
  replaceSettingValue(environmentId: string, settingId: number, body: Rec, query?: Reason): Promise<Rec>;
  getIntegrationLinkDetails(integrationLinkType: string, key: string): Promise<Rec>;
  connectJira(body?: Rec): Promise<void>;
  jiraAddOrUpdateIntegrationLink(environmentId: string, settingId: number, key: string, body?: Rec): Promise<Rec>;
  getMe(): Promise<Rec>;
  getOrganizations(): Promise<unknown[]>;
  getOrganizationAuditLogs(organizationId: string, query?: OrgAuditQuery): Promise<unknown[]>;
  getOrganizationMembers(organizationId: string): Promise<unknown[]>;
  deleteOrganizationMember(organizationId: string, userId: string): Promise<void>;
  addMemberToGroup(organizationId: string, userId: string, body: Rec): Promise<void>;
  createProduct(organizationId: string, body: Rec): Promise<Rec>;
  deletePermissionGroup(permissionGroupId: number): Promise<void>;
  getPermissionGroup(permissionGroupId: number): Promise<Rec>;
  updatePermissionGroup(permissionGroupId: number, body: Rec): Promise<Rec>;
  getProducts(): Promise<unknown[]>;
  deleteProduct(productId: string): Promise<void>;
  getProduct(productId: string): Promise<Rec>;
  updateProduct(productId: string, body: Rec): Promise<Rec>;
  getAuditLogs(productId: string, query?: ProductAuditQuery): Promise<unknown[]>;
  getConfigs(productId: string): Promise<unknown[]>;
  createConfig(productId: string, body: Rec): Promise<Rec>;
  getEnvironments(productId: string): Promise<unknown[]>;
  createEnvironment(productId: string, body: Rec): Promise<Rec>;
  getProductMembers(productId: string): Promise<unknown[]>;
  inviteMember(productId: string, body: Rec): Promise<void>;
  deleteProductMember(productId: string, userId: string): Promise<void>;
  getPermissionGroups(productId: string): Promise<unknown[]>;
  createPermissionGroup(productId: string, body: Rec): Promise<Rec>;
  getSegments(productId: string): Promise<unknown[]>;
  createSegment(productId: string, body: Rec): Promise<Rec>;
  getTags(productId: string): Promise<unknown[]>;
  createTag(productId: string, body: Rec): Promise<Rec>;
  deleteSegment(segmentId: string): Promise<void>;
  getSegment(segmentId: string): Promise<Rec>;
  updateSegment(segmentId: string, body: Rec): Promise<Rec>;
  deleteSetting(settingId: number): Promise<void>;
  getSetting(settingId: number): Promise<Rec>;
  updateSetting(settingId: number, body: unknown[]): Promise<Rec>;
  getSettingValueBySdkKey(settingKeyOrId: string, sdkKey?: string): Promise<Rec>;
  updateSettingValueBySdkKey(settingKeyOrId: string, body: unknown[], options?: ReasonAndSdkKey): Promise<Rec>;
  replaceSettingValueBySdkKey(settingKeyOrId: string, body: Rec, options?: ReasonAndSdkKey): Promise<Rec>;
  deleteTag(tagId: number): Promise<void>;
  getTag(tagId: number): Promise<Rec>;
  updateTag(tagId: number, body: Rec): Promise<Rec>;
  getSettingsByTag(tagId: number): Promise<unknown[]>;
}

interface Extra {
  reason?: string;
  sdkKey?: string;
}

type Callable = (this: ConfigCatClient, ...args: unknown[]) => Promise<unknown>;

const prototype = ConfigCatClient.prototype as unknown as Record<string, Callable>;

for (const [index, path, operationId, flags] of ROUTES) {
  const method = METHODS[index] ?? "GET";
  const names = [...path.matchAll(PARAM)].map((match) => match[1] ?? "");
  prototype[operationId] = function (this: ConfigCatClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: PathParams = {};
    names.forEach((name, position) => {
      pathParams[name] = args[position] as string | number;
    });
    const opts: RequestOptions = { pathParams };
    let next = names.length;
    if (flags & (BODY | MAYBE_BODY)) {
      opts.body = args[next];
      next += 1;
    }
    const extra = args[next] as Extra | string | undefined;
    if (flags & SDKKEY) {
      const sdkKey = typeof extra === "string" ? extra : extra?.sdkKey;
      if (sdkKey !== undefined) opts.headers = { "X-CONFIGCAT-SDKKEY": sdkKey };
    }
    if (flags & QUERY) {
      const reason = typeof extra === "string" ? undefined : extra?.reason;
      if (reason !== undefined) opts.query = { reason };
    }
    return this.request(method, path, opts);
  };
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([index, path, operationId]) => ({
  method: METHODS[index] ?? "GET",
  path,
  operationId,
}));
