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
type Credentials = { username: string; password: string };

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
  getCredentials?: () => Promise<Credentials | undefined> | Credentials | undefined;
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
const CONTROL = /[\u0000-\u0008\u000A-\u001F\u007F]/;
const UNSAFE_PATH = /[/\\%]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const MAX_PARAM_LENGTH = 2048;
const MAX_BODY_DEPTH = 12;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_PATTERNS: readonly RegExp[] = [/Basic\s+[A-Za-z0-9+/=]+/gi, /Bearer\s+[A-Za-z0-9._~+/=-]+/gi];
const REDACTED = "[redacted]";

function retryable(status: number): boolean {
  return RETRYABLE.includes(String(status));
}

/** Removes credentials and auth tokens from any text that may be surfaced. */
export function redact(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const pattern of SECRET_PATTERNS) out = out.replace(pattern, REDACTED);
  for (const secret of secrets) {
    if (secret.length > 0) out = out.split(secret).join(REDACTED);
  }
  return out;
}

/** Rejects header values that could smuggle extra headers (CRLF injection). */
function guard(value: string): string {
  if (CRLF.test(value) || CONTROL.test(value)) {
    throw new Error("Refusing to send a header value containing control characters (CR/LF injection)");
  }
  return value;
}

/**
 * Deep-copies untrusted JSON without ever assigning `__proto__`,
 * `constructor` or `prototype`, and refuses pathologically nested payloads.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) throw new Error("Payload nesting exceeds the maximum allowed depth");
  if (Array.isArray(value)) return value.map((item) => sanitizeJson(item, depth + 1));
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    out[key] = sanitizeJson(item, depth + 1);
  }
  return out;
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
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (!pathTemplate.startsWith("/") || pathTemplate.startsWith("//") || pathTemplate.includes("\\")) {
    throw new Error("Path template must be absolute, single-slashed and free of backslashes");
  }
  const relative = pathTemplate.replace(PARAM, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
    const raw = String(value);
    if (raw.length === 0) throw new Error("Path parameter must not be empty");
    if (raw.length > MAX_PARAM_LENGTH) throw new Error("Path parameter exceeds the maximum allowed length");
    if (CRLF.test(raw) || CONTROL.test(raw)) throw new Error("Path parameter must not contain control characters");
    if (UNSAFE_PATH.test(raw) || raw.includes("..")) throw new Error(`Unsafe path parameter: ${redact(raw)}`);
    return encodeURIComponent(raw);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${relative}`);
  if (url.origin !== base.origin || url.host !== base.host) throw new Error("Resolved URL escaped the configured origin");
  if (url.username.length > 0 || url.password.length > 0) throw new Error("Resolved URL must not carry credentials");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || FORBIDDEN_KEYS.has(key)) continue;
      url.searchParams.set(key, String(value));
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

/** Rejects header names that are not RFC 7230 tokens. */
function guardName(name: string): string {
  if (!HEADER_NAME.test(name)) throw new Error(`Invalid header name: ${redact(name)}`);
  return name;
}

/** Typed client for the ConfigCat Public Management API v1. */
export class ConfigCatClient {
  declare readonly baseUrl: string;
  declare private readonly options: ConfigCatClientOptions;
  declare private readonly fetchFn: typeof globalThis.fetch;
  declare private readonly maxRetries: number;
  declare private readonly baseDelayMs: number;
  declare private readonly timeoutMs: number;
  declare private pending: Promise<Credentials | undefined> | null;

  constructor(options: ConfigCatClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.configcat.com";
    this.options = options;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.pending = null;
  }

  /**
   * Resolves credentials once per in-flight refresh so concurrent requests
   * cannot race each other into stale or duplicated token refreshes.
   */
  private credentials(): Promise<Credentials | undefined> {
    if (this.options.username !== undefined && this.options.password !== undefined) {
      return Promise.resolve({ username: this.options.username, password: this.options.password });
    }
    const supplier = this.options.getCredentials;
    if (!supplier) return Promise.resolve(undefined);
    if (this.pending === null) {
      this.pending = Promise.resolve()
        .then(() => supplier())
        .finally(() => {
          this.pending = null;
        });
    }
    return this.pending;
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
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.options.headers ?? {})) headers.set(guardName(key), guard(value));
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(guardName(key), guard(value));
    const supplied = await this.credentials();
    const secrets: string[] = [];
    if (supplied) {
      const encoded = base64(`${supplied.username}:${supplied.password}`);
      secrets.push(encoded, supplied.password);
      headers.set("Authorization", guard(`Basic ${encoded}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(sanitizeJson(opts.body));
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      const status = response.status;
      const error = new ConfigCatApiError(redact(`HTTP ${status} for ${method} ${url}`, secrets), status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (retryable(status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } catch (err) {
      if (err instanceof ConfigCatApiError) throw err;
      const detail = err instanceof Error ? redact(err.message, secrets) : "transport failure";
      throw new ConfigCatApiError(redact(`Request failed for ${method} ${url}: ${detail}`, secrets), 0, undefined);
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
