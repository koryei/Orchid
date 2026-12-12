/**
 * HTTP engine of The Racing API SDK: Basic-auth with single-flight credential
 * refresh, origin locking, retry/backoff with `Retry-After`, per-attempt
 * timeouts, caller aborts, JSON decoding and credential redaction.
 */
import type { ClientOptions, Credentials, FetchLike, QueryRecord, RequestOptions } from "./types";
import { assertSafeHeader, assertSameOrigin, encodePathSegment, isForbiddenKey, redactSecrets } from "./security";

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

const DEFAULT_BASE_URL = "https://api.theracingapi.com/";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const PATH_PARAM = /\{(\w+)\}/;

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return `Basic ${btoa(String.fromCharCode(...bytes))}`;
}

/** True when a signal was supplied and has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Abort-aware backoff sleep: a caller abort cancels the wait immediately. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new Error("The operation was aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse a JSON body. Empty payloads decode to `null` on success (an empty 204
 * still yields a JSON-serialisable value for MCP text content) and to
 * `undefined` on failure; truncated JSON on a success status is an error.
 */
function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.trim().length === 0) {
    return ok ? null : undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** `Retry-After` in milliseconds: delta-seconds or an HTTP date (chaos: jitter/negative). */
export function retryAfterMs(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  const delta = date - Date.now();
  return delta > 0 ? delta : null;
}

/**
 * Builds a same-origin URL for a known endpoint path, dropping forbidden
 * (prototype-polluting) keys, empty values and repeating array parameters.
 */
export function buildEndpointUrl(baseUrl: string, origin: string, path: string, query: QueryRecord = {}): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  assertSameOrigin(url, origin);
  for (const [key, value] of Object.entries(query)) {
    if (isForbiddenKey(key) || value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, item);
      }
    } else if (typeof value === "string") {
      url.searchParams.append(key, value);
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/**
 * Typed client engine for an API whose operations are described by a path
 * template table. `index` selects the template; `one` fills its single path
 * parameter with a validated, encoded segment.
 */
export class RacingHttpEngine {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly paths: readonly string[];
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly refreshCredentials: (() => Promise<Credentials | null>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | null> | null = null;

  constructor(paths: readonly string[], options: ClientOptions = {}) {
    this.paths = paths;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
    if (options.username !== undefined) {
      assertSafeHeader("Authorization", options.username);
    }
    if (options.password !== undefined) {
      assertSafeHeader("Authorization", options.password);
    }
    this.username = options.username;
    this.password = options.password;
    this.refreshCredentials = options.refreshCredentials;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The only origin this client is permitted to contact (SSRF lock). */
  get allowedOrigin(): string {
    return this.origin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryRecord = {}): URL {
    return buildEndpointUrl(this.baseUrl, this.origin, path, query);
  }

  /** Single path-parameter call: the parameter name comes from the template itself. */
  one<T>(index: number, value: string, query: object, options: RequestOptions): Promise<T> {
    const param = PATH_PARAM.exec(this.paths[index] ?? "")?.[1];
    return this.send<T>(index, param === undefined ? {} : { [param]: value }, query, options);
  }

  /** Query-only call against a template without path parameters. */
  call<T>(index: number, query: object, options: RequestOptions): Promise<T> {
    return this.send<T>(index, {}, query, options);
  }

  private resolvePath(template: string, params: Record<string, string>): string {
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    for (const segment of resolved.split("/")) {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal detected");
      }
    }
    return resolved;
  }

  /** Redact configured credentials from any text that may surface in an error. */
  private redact(text: string): string {
    const secrets: string[] = [];
    if (this.password !== undefined) {
      secrets.push(this.password);
    }
    if (this.username !== undefined) {
      secrets.push(this.username);
    }
    return redactSecrets(text, secrets);
  }

  private async deriveAuthorization(): Promise<string | null> {
    if (this.refreshCredentials !== undefined) {
      const fresh = await this.refreshCredentials();
      if (fresh === null) {
        return null;
      }
      assertSafeHeader("Authorization", fresh.username);
      assertSafeHeader("Authorization", fresh.password);
      return basicAuth(fresh.username, fresh.password);
    }
    const username = this.username;
    const password = this.password;
    if (username === undefined || password === undefined) {
      return null;
    }
    return basicAuth(username, password);
  }

  /** Single-flight credential resolution: concurrent calls share one derivation. */
  private async resolveAuthorization(): Promise<string | null> {
    if (this.authInFlight === null) {
      const inFlight = this.deriveAuthorization();
      this.authInFlight = inFlight;
      try {
        return await inFlight;
      } finally {
        if (this.authInFlight === inFlight) {
          this.authInFlight = null;
        }
      }
    }
    return this.authInFlight;
  }

  private async send<T>(
    index: number,
    pathParams: Record<string, string>,
    query: object,
    options: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(this.paths[index] ?? "", pathParams);
    const filtered: QueryRecord = {};
    for (const [key, value] of Object.entries(query)) {
      if (key in pathParams || isForbiddenKey(key)) {
        continue;
      }
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        filtered[key] = value;
      } else if (Array.isArray(value)) {
        filtered[key] = value.filter((item): item is string => typeof item === "string");
      }
    }
    const url = this.buildUrl(path, filtered);
    const authorization = await this.resolveAuthorization();

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(options.signal)) {
        throw new Error("The operation was aborted");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeader(key, key), assertSafeHeader(key, value));
        }
        if (authorization !== null) {
          headers.set("Authorization", authorization);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          const advised = retryAfterMs(response.headers.get("Retry-After"));
          await sleep(advised === null ? this.baseDelayMs * (attempt + 1) : Math.min(advised, 2_000), options.signal);
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for GET ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = controller.signal.aborted || isAborted(options.signal);
        if (aborted || attempt >= this.maxRetries) {
          if (timedOut && !isAborted(options.signal)) {
            throw new Error(this.redact(`Request timed out after ${this.timeoutMs}ms`));
          }
          throw error instanceof Error ? new Error(this.redact(error.message)) : error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}
