/**
 * Request engine for the Cloud SQL Admin SDK: URL building, single-flight
 * bearer tokens, timeout, retry with backoff and secret-safe error reporting.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`).
 */
import {
  CONTROL_CHARS,
  TRAVERSAL,
  encodePathParam,
  inspectJsonPayload,
  isSafeKey,
  redactError,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type SqlAdminFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type SqlAdminQueryValue = string | number | boolean | null | undefined;

/** Any JSON primitive. */
export type SqlAdminPrimitive = string | number | boolean | null;

/** A JSON object returned by or sent to the Cloud SQL Admin API. */
export interface SqlAdminJsonObject {
  [key: string]: SqlAdminJsonValue | undefined;
}

/** Any JSON value. */
export type SqlAdminJsonValue = SqlAdminPrimitive | SqlAdminJsonObject | SqlAdminJsonValue[];

/** Error thrown for non-2xx responses or malformed payloads. */
export class SqlAdminApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SqlAdminApiError";
    this.status = status;
    this.body = body;
  }
}

/** Declarative shape of one operation: method, path template and parameters. */
export interface SqlAdminOperation {
  readonly method: string;
  readonly template: string;
  readonly query: readonly string[];
  readonly body: boolean;
}

/** Constructor options for the transport. */
export interface SqlAdminTransportConfig {
  /** API root, defaults to the public Cloud SQL endpoint. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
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
  /** Single-flight OAuth token provider shared by concurrent requests. */
  accessTokenProvider?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: SqlAdminFetch;
}

/** Per-call options merged into every request. */
export interface SqlAdminRequestOptions {
  signal?: AbortSignal;
  accessToken?: string;
  oauthToken?: string;
  key?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: string;
}

const DEFAULT_BASE_URL = "https://sqladmin.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Extract `{name}` placeholders from a path template, in order. */
export function templateParams(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Declarative operation row built from a method, template and query names. */
export function operation(
  method: string,
  template: string,
  query: readonly string[] = [],
  body = false
): SqlAdminOperation {
  return { method, template, query, body };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): SqlAdminJsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as SqlAdminJsonValue;
  } catch {
    if (ok) {
      throw new SqlAdminApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Shared request engine behind every generated SDK method. */
export class SqlAdminTransport {
  readonly baseUrl: string;
  /** Current bearer token, refreshed by {@link SqlAdminTransportConfig.accessTokenProvider}. */
  protected accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly fetchFn: SqlAdminFetch;
  private pendingToken: Promise<string> | null = null;

  constructor(options: SqlAdminTransportConfig = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = Object.freeze(headers);
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.tokenProvider = options.accessTokenProvider;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, SqlAdminQueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (CONTROL_CHARS.test(base)) {
      throw new Error("Invalid base URL: control characters are not allowed");
    }
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed");
    }
    if (CONTROL_CHARS.test(relative)) {
      throw new Error("Invalid endpoint path");
    }
    if (TRAVERSAL.test(relative)) {
      throw new Error("Path traversal blocked in endpoint path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!isSafeKey(key)) {
        throw new Error(`Invalid query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute one operation: substitute path parameters, merge query
   * parameters, guard the body, then send with timeout, retry and
   * single-flight auth.
   */
  protected async send(
    op: SqlAdminOperation,
    params: Record<string, unknown>,
    extraQuery: Record<string, SqlAdminQueryValue> = {},
    options: SqlAdminRequestOptions = params as unknown as SqlAdminRequestOptions
  ): Promise<SqlAdminJsonObject> {
    const path = op.template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathParam(name, String(value));
    });
    const merged: Record<string, SqlAdminQueryValue> = {
      "$.xgafv": options.xgafv,
      access_token: options.accessToken,
      alt: options.alt,
      callback: options.callback,
      fields: options.fields,
      key: options.key ?? this.apiKey,
      oauth_token: options.oauthToken,
      prettyPrint: options.prettyPrint,
      quotaUser: options.quotaUser,
      upload_protocol: options.uploadProtocol,
      uploadType: options.uploadType,
    };
    for (const name of op.query) {
      const value = params[name];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        merged[name] = value;
      }
    }
    for (const [key, value] of Object.entries(extraQuery)) {
      if (value !== undefined && value !== null && value !== "") {
        merged[key] = value;
      }
    }
    const url = this.buildUrl(path, merged);
    const body = op.body ? (params.body as SqlAdminJsonObject | undefined) : undefined;
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      const problem = inspectJsonPayload(JSON.parse(payload));
      if (problem !== null) {
        throw new Error(problem);
      }
    }
    const secrets = (): (string | undefined)[] => [
      this.accessToken,
      options.accessToken,
      options.oauthToken,
      this.apiKey,
      options.key,
    ];
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url, {
          method: op.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return (parsed ?? {}) as SqlAdminJsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new SqlAdminApiError(
          redactSecrets(`HTTP ${response.status} for ${op.method} ${path}`, secrets()),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SqlAdminApiError) {
          throw error;
        }
        // A caller abort must stop retrying immediately, not after the backoff.
        if (options.signal?.aborted === true || attempt >= this.maxRetries) {
          throw redactError(error, secrets());
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /**
   * Resolve the bearer token exactly once per concurrent burst: every caller
   * awaits the same in-flight promise, so a refresh race cannot leak or
   * duplicate tokens.
   */
  private resolveToken(): Promise<string> {
    if (!this.tokenProvider) {
      return Promise.resolve(this.accessToken ?? "");
    }
    if (this.pendingToken === null) {
      const provider = this.tokenProvider;
      this.pendingToken = provider()
        .then((token) => {
          this.accessToken = token;
          return token;
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}
