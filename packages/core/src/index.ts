export interface HttpRetryConfig {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface CoreClientConfig extends HttpRetryConfig {
  baseUrl: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

export function buildSafeUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string | number | boolean>, query?: Record<string, unknown>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_m, key: string) => {
    const val = pathParams?.[key];
    if (val === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(val);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const cleanRel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${cleanRel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    }
  }
  return url.toString();
}

export class SingleFlightTokenCache {
  private inflight: Promise<string> | null = null;
  private token: string | null = null;
  private expiresAt = 0;

  async get(refresh: () => Promise<{ token: string; expiresInSec: number }>, forceRefresh = false): Promise<string> {
    const now = Date.now();
    if (!forceRefresh && this.token && now < this.expiresAt - 5000) {
      return this.token;
    }
    if (!this.inflight) {
      this.inflight = refresh()
        .then((res) => {
          this.token = res.token;
          this.expiresAt = Date.now() + Math.max(1, res.expiresInSec) * 1000;
          return res.token;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  clear(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}

export async function requestJson<T>(
  cfg: CoreClientConfig,
  method: string,
  pathTemplate: string,
  opts?: {
    pathParams?: Record<string, string | number | boolean>;
    query?: Record<string, unknown>;
    body?: unknown;
    headers?: Record<string, string>;
  }
): Promise<T> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 15_000;
  const url = buildSafeUrl(cfg.baseUrl, pathTemplate, opts?.pathParams, opts?.query);

  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const headers = new Headers();
    if (cfg.headers) {
      for (const [k, v] of Object.entries(cfg.headers)) {
        headers.set(k, sanitizeHeaderValue(v));
      }
    }
    if (opts?.headers) {
      for (const [k, v] of Object.entries(opts.headers)) {
        headers.set(k, sanitizeHeaderValue(v));
      }
    }
    if (cfg.getAuthHeader) {
      const auth = await cfg.getAuthHeader();
      if (auth) {
        headers.set("Authorization", sanitizeHeaderValue(auth));
      }
    }
    let bodyStr: string | undefined;
    if (opts?.body !== undefined) {
      headers.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(opts.body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, { method, headers, body: bodyStr, signal: controller.signal });
      clearTimeout(timer);
      const text = await res.text();
      let parsed: unknown = undefined;
      if (text.length > 0) {
        try {
          parsed = JSON.parse(text);
        } catch {
          if (res.ok) {
            throw new ApiError(`Malformed JSON response (${res.status})`, res.status, text);
          }
          parsed = text;
        }
      }
      if (res.ok) {
        return parsed as T;
      }
      const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
      if (retryable && attempt < maxRetries) {
        const ra = Number(res.headers.get("Retry-After") ?? "0");
        const delay = ra > 0 ? Math.min(ra * 1000, 2000) : baseDelayMs * (attempt + 1);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw new ApiError(`HTTP ${res.status}`, res.status, parsed);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (err instanceof ApiError && err.status < 500 && err.status !== 429) {
        throw err;
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

/** Options accepted by every generated SDK operation method. */
export interface OperationRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Maps an operation-id union to camel-cased SDK methods, so a package only
 * declares its operation ids instead of hand-writing one method per endpoint.
 */
export type OperationMethods<Ops extends string> = {
  [K in Ops as Uncapitalize<K>]: (
    input?: Record<string, unknown>,
    options?: OperationRequestOptions
  ) => Promise<Record<string, unknown>>;
};

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** True when an HTTP status should be retried with backoff. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function backoffDelay(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Parses a JSON body, falling back to the raw text for non-JSON payloads. */
export function parseJsonOrText(text: string): unknown {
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
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Expands `{name}` placeholders with URL-encoded values, rejecting values that
 * would smuggle a path separator or traversal sequence.
 */
export function expandPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw.length === 0 || raw === "." || raw === "..") {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

export * from "./customer-insights";

/**
 * Appends the named pagination fields of `body` to `path`, dropping fields that
 * are absent or not scalar. Shared by every table-driven SDK client.
 */
export function appendPaging(
  path: string,
  body: Readonly<Record<string, unknown>>,
  keys: readonly string[]
): string {
  const params: Record<string, string | number | boolean | undefined> = {};
  for (const key of keys) {
    const value = body[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[key] = value;
    }
  }
  return appendQuery(path, params);
}

export * from "./codebuild-models";
export * from "./codebuild-requests";

export * from "./origin-lock";
export * from "./guarded-input";
export * from "./sdk-table";
export * from "./mcp-schema";
export {
  TableTransport,
  SdkApiError,
  type JsonObject,
  type SdkEndpointSpec,
  type SdkRequestOptions,
  type TableClientConfig,
  type SdkCallOptions,
} from "./table-transport";

export * from "./wellarchitected-types";
export * from "./route-client";

export * from "./aws-json";

export * from "./datashare-kit";

export * from "./azure-rp-guards";
export * from "./azure-rp-client";

export * from "./azure-rp-dispatch";

export * from "./azure-rp-mcp";

export * from "./aws-json-hardening";
export * from "./aws-sigv4";
export * from "./aws-json-signed";
export * from "./azure-security-center";
export * from "./azure-security-transport";

export * from "./rp-kit-hardening";
export * from "./rp-kit-routes";
export * from "./rp-kit-request";
export * from "./rp-kit-schema";
export * from "./rp-kit-version";

export * from "./trusthub-security";
export * from "./oauth-provider";

export * from "./azure-rp-resources";

export * from "./mcp";
export { assertSafeJsonPayload } from "./azure-rp-resources";
export type { Resource, TagValue } from "./azure-rp-resources";
export * from "./mcp";
export { assertSafeJsonPayload } from "./azure-rp-resources";
export type { Resource, TagValue } from "./azure-rp-resources";
export * from "./billing-conductor";
export * from "./batch-kit";
export * from "./batch-transport";
export * from "./batch-mcp";
export * from "./batch-surface";

export {
  buildUrl as buildArmUrl,
  encodeScope,
  encodeSegment,
  expandPath as expandArmPath,
  parseBody as parseArmBody,
  pathParamNames as templateParamNames,
  sendRequest,
} from "./consumption-kit";
export type { KitFetch, QueryValue as ArmQueryValue, RequestEngineConfig } from "./consumption-kit";
export { abortError, withAbort } from "./abort-kit";
export { OAuthTokenProvider } from "./oauth-token-provider";
export type { OAuthToken, OAuthTokenProviderOptions, TokenRefresher } from "./oauth-token-provider";
