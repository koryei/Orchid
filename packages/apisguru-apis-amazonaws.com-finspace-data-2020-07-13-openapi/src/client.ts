/**
 * Zero-dependency TypeScript SDK for the Amazon FinSpace Data API (2020-07-13).
 *
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is described by one compact row of the
 * table in `./rows`, and one shared transport turns a row plus a bag of
 * arguments into a request, so the client stays tiny while covering 100% of
 * the OpenAPI operations.
 *
 * The transport is hard against hostile input: path parameters are
 * traversal-checked after repeated percent-decoding, request paths are
 * origin-locked, header names and values are validated before they reach
 * `Headers`, prototype-polluting keys are refused anywhere in an argument
 * bag, and access tokens are single-flight refreshed and never echoed in an
 * error message.
 */
import { ROWS, rowName, rowParts, type OperationNames } from "./rows";

/** Loose JSON object shape used for free-form payloads. */
export type JsonObject = Record<string, unknown>;

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for the SDK client. */
export interface FinSpaceDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Supplies a bearer token; concurrent calls share one in-flight refresh. */
  getToken?: () => Promise<string>;
}

/** Error thrown for every non-2xx response. */
export class FinSpaceDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FinSpaceDataApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://finspace-api.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE = [429, 500, 502, 503, 504];

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];

const MAX_SCAN_DEPTH = 8;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => rowParts(row));

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function delay(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return 50 * (attempt + 1);
}

/** True when the caller's signal exists and has already fired. */
function aborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function dangerous(raw: string): boolean {
  if (CONTROL_CHARS.test(raw) || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    return true;
  }
  return /^\.+$/.test(raw);
}

/**
 * True when a path parameter would still be hostile after the server
 * percent-decodes it once, twice or three times (`%2e%2e%2f`, `..%252f`).
 */
function unsafeParam(raw: string): boolean {
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    if (dangerous(current)) return true;
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return false;
    }
    if (next === current) return false;
    current = next;
  }
  return dangerous(current);
}

/** Percent-encodes a path parameter, rejecting traversal and control characters. */
function encodeParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) throw new Error("Empty path parameter");
  if (unsafeParam(raw)) throw new Error("Unsafe path parameter");
  return encodeURIComponent(raw);
}

/** Substitutes `{name}` placeholders with encoded values. */
function fillPath(path: string, params: Record<string, unknown>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
    return encodeParam(value as string | number | boolean);
  });
}

/** Appends query values, dropping empty ones and expanding arrays. */
function appendQuery(path: string, query: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) return path;
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Validates a header pair without ever echoing a value or a raw name. */
function assertHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) throw new Error("Unsafe header name");
  if (CONTROL_CHARS.test(value)) throw new Error(`Unsafe header value for ${name}`);
}

/** Refuses `__proto__`, `constructor` and `prototype` anywhere in a payload. */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_SCAN_DEPTH || value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) assertSafePayload(item, depth + 1);
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.includes(key)) throw new Error(`Unsafe parameter name: ${key}`);
    assertSafePayload(record[key], depth + 1);
  }
}

/** Null-prototype bag so no key can ever reach the prototype chain. */
function bag(): Record<string, unknown> {
  return Object.create(null) as Record<string, unknown>;
}

/** Argument bag accepted by every generated SDK method. */
export type CallArgs = JsonObject;

/** Shape of the generated SDK method for one operation. */
export type OperationMethod = (args?: CallArgs, options?: RequestOptions) => Promise<unknown>;

/** The generated methods, keyed by camelCase operation name. */
export type ClientMethods = { [K in OperationNames]: OperationMethod };

/**
 * Transport shared by every operation: origin locking, header validation,
 * timeouts, abort signals, single-flight token refresh and retry with
 * backoff live here, once.
 */
class Transport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly getToken: (() => Promise<string>) | undefined;
  private pendingToken: Promise<string> | null = null;
  private cachedToken: string | null = null;

  constructor(config: FinSpaceDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://finspace-api.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.getToken = config.getToken;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query: Record<string, unknown> = {}): string {
    const base = new URL(this.baseUrl);
    const relative = appendQuery(path.startsWith("/") ? path : `/${path}`, query);
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (CONTROL_CHARS.test(relative)) {
      throw new Error("Refusing to send a request with control characters");
    }
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /**
   * Returns the bearer token, sharing one in-flight refresh between all
   * concurrent callers so a rotating token is never fetched twice, and
   * reusing the issued token until {@link releaseToken} clears it.
   */
  async token(): Promise<string> {
    if (this.getToken === undefined) return "";
    if (this.cachedToken !== null) return this.cachedToken;
    if (this.pendingToken === null) {
      this.pendingToken = this.getToken()
        .then((value) => {
          this.cachedToken = value;
          return value;
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Drops the cached token so the next call performs a fresh refresh. */
  releaseToken(): void {
    this.cachedToken = null;
  }

  /**
   * Runs `work` with a per-attempt timeout controller that is also aborted
   * when the caller's signal fires.
   */
  private async withDeadline<T>(
    external: AbortSignal | undefined,
    work: (signal: AbortSignal) => Promise<T>
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    if (aborted(external)) controller.abort();
    try {
      return await work(controller.signal);
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  /** Sends one request for a table row, retrying transient failures. */
  async call<T>(
    operationId: string,
    args: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ROWS.find((entry) => entry.endsWith(` ${operationId}`));
    if (row === undefined) throw new Error(`Unknown operation: ${operationId}`);
    assertSafePayload(args);
    const { method, path } = rowParts(row);
    const hashAt = path.indexOf("#");
    const template = hashAt < 0 ? path : path.slice(0, hashAt);
    const pathParams = bag();
    for (const match of template.matchAll(/\{([^}]+)\}/g)) {
      const key = match[1] ?? "";
      const value = args[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      pathParams[key] = value;
    }
    const rest = bag();
    for (const [key, value] of Object.entries(args)) {
      if (!(key in pathParams)) rest[key] = value;
    }
    const query = bag();
    if (hashAt >= 0) {
      for (const key of path.slice(hashAt + 1).split("&")) {
        if (rest[key] === undefined) throw new Error(`Missing required query parameter: ${key}`);
        query[key] = rest[key];
        delete rest[key];
      }
    }
    const carriesBody = method === "POST" || method === "PUT";
    const body = bag();
    for (const [key, value] of Object.entries(rest)) {
      if (value === undefined) continue;
      if (carriesBody) body[key] = value;
      else query[key] = value;
    }
    const url = this.buildUrl(fillPath(template, pathParams), query);
    const payload = carriesBody && Object.keys(body).length > 0 ? JSON.stringify(body) : undefined;
    const external = options.signal ?? this.signal;
    const extraHeaders = options.headers ?? {};

    for (let attempt = 0; ; attempt += 1) {
      if (aborted(external)) throw new Error(`Request aborted: ${operationId}`);
      try {
        const result = await this.withDeadline(external, async (signal) => {
          const headers = new Headers();
          for (const [key, value] of Object.entries(this.defaultHeaders)) {
            assertHeader(key, String(value));
            headers.set(key, String(value));
          }
          for (const [key, value] of Object.entries(extraHeaders)) {
            assertHeader(key, String(value));
            headers.set(key, String(value));
          }
          const token = await this.token();
          if (token.length > 0) {
            assertHeader("Authorization", token);
            headers.set("Authorization", `Bearer ${token}`);
          }
          if (payload !== undefined) headers.set("Content-Type", "application/json");
          const response = await this.fetchImpl(url, { method, headers, body: payload, signal });
          const parsed = parseBody(await response.text());
          if (response.ok) return { done: true, value: parsed as T };
          const retryAfter = response.headers.get("Retry-After");
          if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
            await wait(delay(attempt, retryAfter));
            return { done: false, value: undefined as T };
          }
          throw new FinSpaceDataApiError(
            `HTTP ${response.status} for ${operationId}`,
            response.status,
            parsed
          );
        });
        if (result.done) return result.value;
      } catch (error) {
        if (error instanceof FinSpaceDataApiError) throw error;
        if (attempt >= this.maxRetries || aborted(external)) throw error;
        await wait(delay(attempt, null));
      }
    }
  }
}

const methods = Transport.prototype as unknown as Record<string, OperationMethod>;

for (const row of ROWS) {
  const { operationId } = rowParts(row);
  methods[rowName(operationId)] = function generated(
    this: Transport,
    args: CallArgs = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(operationId, args, options);
  };
}

/** Client for the Amazon FinSpace Data API: transport plus one method per operation. */
export type FinSpaceDataClient = Transport & ClientMethods;

/** Client constructor for the Amazon FinSpace Data API. */
export const FinSpaceDataClient = Transport as unknown as {
  new (config?: FinSpaceDataClientConfig): FinSpaceDataClient;
};

/** Creates a client with the given configuration. */
export function createClient(config: FinSpaceDataClientConfig = {}): FinSpaceDataClient {
  return new FinSpaceDataClient(config);
}
