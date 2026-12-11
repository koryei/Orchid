/**
 * Zero-dependency TypeScript SDK for AWS IoT TwinMaker (2021-11-29).
 *
 * Every operation lives in one table (`./endpoints`) and one shared request
 * function performs the HTTP work using Web Standards only: fetch, URL,
 * URLSearchParams, Headers and AbortController.
 */
import { OPS } from "./endpoints";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** A query string value; arrays expand to repeated parameters. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/**
 * Credential source used by the client.
 *
 * `refreshToken` may be called concurrently by many in-flight requests; the
 * client guarantees at most one refresh call is running at any time
 * (single-flight) and hands the fresh token to every waiter.
 */
export interface TokenProvider {
  getToken(): string | null | Promise<string | null>;
  refreshToken(): Promise<string>;
}

/** Configuration for the client. */
export interface TwinMakerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxRetryDelayMs?: number;
  auth?: TokenProvider;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TwinMakerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TwinMakerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iottwinmaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_MAX_RETRY_DELAY_MS = 2000;

type Row = (typeof OPS)[number];
type Lower<S extends string> = S extends `${infer A}${infer B}` ? `${Lowercase<A>}${B}` : S;

/** Every SDK method, keyed by the lower-cased operation id. */
export type ClientApi = {
  [R in Row as Lower<R[0]>]-?: (...args: unknown[]) => Promise<JsonObject>;
};

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(
  ([operationId, method, path]) => ({ method, path, operationId })
);

/** Percent-encodes one path parameter so it can never traverse the path. */
export function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/** Substitutes `{name}` placeholders with percent-encoded path parameters. */
function fill(path: string, values: readonly string[]): string {
  let index = 0;
  return path.replace(/\{[^}]+\}/g, () => segment(values[index++] ?? ""));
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

/** Appends query parameters to `path`, keeping any fragment at the end. */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, String(item)]);
      }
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

/**
 * Parses an HTTP `Retry-After` header (delta-seconds or an HTTP date) into a
 * delay in milliseconds. Returns `null` when the header is absent or invalid.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - Date.now());
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(
  attempt: number,
  baseDelayMs: number,
  retryAfterMs: number | null,
  capMs: number
): number {
  if (retryAfterMs !== null) {
    return Math.min(retryAfterMs, capMs);
  }
  return Math.min(baseDelayMs * 2 ** attempt, capMs);
}

/**
 * Transport for AWS IoT TwinMaker: timeouts, abort signals, retry with
 * backoff and single-flight OAuth refresh all live here.
 */
class Transport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxRetryDelayMs: number;
  private readonly auth: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(config: TwinMakerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://iottwinmaker.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
    this.auth = config.auth;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async currentToken(): Promise<string | null> {
    if (this.auth === undefined) {
      return null;
    }
    return this.auth.getToken();
  }

  /**
   * Single-flight refresh: concurrent 401s share one refresh call instead of
   * stampeding the identity provider.
   */
  private refreshTokenOnce(): Promise<string> {
    const auth = this.auth;
    if (auth === undefined) {
      return Promise.reject(new Error("no token provider configured"));
    }
    if (this.refreshInFlight === null) {
      const pending = auth.refreshToken().finally(() => {
        if (this.refreshInFlight === pending) {
          this.refreshInFlight = null;
        }
      });
      this.refreshInFlight = pending;
    }
    return this.refreshInFlight;
  }

  /** Performs one endpoint call with retries, timeouts and token refresh. */
  async request(
    method: string,
    operationId: string,
    path: string,
    body?: JsonObject,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(query === undefined ? path : appendQuery(path, query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const token = await this.currentToken();
        if (token !== null && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (response.status === 401 && this.auth !== undefined && !refreshed) {
          refreshed = true;
          await this.refreshTokenOnce();
          continue;
        }
        const aborted = external?.aborted === true;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries && !aborted) {
          const delay = backoffMs(
            attempt,
            50,
            parseRetryAfter(response.headers.get("Retry-After")),
            this.maxRetryDelayMs
          );
          attempt += 1;
          await sleep(delay);
          continue;
        }
        throw new TwinMakerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof TwinMakerApiError) {
          throw error;
        }
        if (external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          const delay = backoffMs(attempt, 50, null, this.maxRetryDelayMs);
          attempt += 1;
          await sleep(delay);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

class Generated extends Transport {
  constructor(config: TwinMakerClientConfig = {}) {
    super(config);
    const self = this as unknown as Record<string, (...args: unknown[]) => Promise<JsonObject>>;
    for (const [id, method, path, pathParams, bodyMode, queryKeys] of OPS) {
      self[id.charAt(0).toLowerCase() + id.slice(1)] = (...args: unknown[]): Promise<JsonObject> => {
        let at = 0;
        const values: string[] = [];
        for (let i = 0; i < pathParams; i += 1) {
          values.push(String(args[at++]));
        }
        const payload = bodyMode === 0 ? undefined : ((args[at++] ?? {}) as JsonObject);
        const query =
          queryKeys.length === 0
            ? undefined
            : (args[at++] as Record<string, QueryValue> | undefined);
        return this.request(
          method,
          id,
          fill(path, values),
          payload,
          query,
          args[at] as RequestOptions | undefined
        );
      };
    }
  }
}

/** The TwinMaker client: transport plus one method per OpenAPI operation. */
export type TwinMakerClient = Generated & ClientApi;

/** Constructs a TwinMaker client with the given configuration. */
export const TwinMakerClient: new (config?: TwinMakerClientConfig) => TwinMakerClient =
  Generated as unknown as new (config?: TwinMakerClientConfig) => TwinMakerClient;

/** Creates a client with the given configuration. */
export function createClient(config: TwinMakerClientConfig = {}): TwinMakerClient {
  return new TwinMakerClient(config);
}
