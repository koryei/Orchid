/**
 * Transport for the Inspector2 SDK.
 *
 * One client class owns URL building, path expansion, query encoding, header
 * and payload validation, timeouts, abort forwarding, retry with backoff,
 * single-flight credential refresh and response parsing. Every operation
 * method is installed from {@link ROUTES}, so no endpoint is hand-written.
 */
import { assertSafeBaseUrl, assertSafeHeader, redactSecrets, sanitizeJson } from "./security";
import { appendQuery, fillPath, type QueryParams } from "./url";
import type { TokenSource } from "./auth";
import { ROUTES, operationIdOf } from "./routes";
import { MAX_INPUT_BYTES } from "./security";
import type { JsonObject } from "./models";

export type { JsonObject } from "./models";

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link Inspector2Client}. */
export interface Inspector2ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Credential source refreshed at most once for concurrent requests. */
  tokenSource?: TokenSource;
  /** Base delay for exponential backoff when no Retry-After is present. */
  retryBaseMs?: number;
  /** Upper bound for any single retry delay. */
  maxRetryDelayMs?: number;
}

/** Error thrown for every non-2xx response. */
export class Inspector2ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "Inspector2ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Region used when the configuration names none. */
export const DEFAULT_REGION = "us-east-1";

/** Service host of one region. */
export const hostFor = (region: string): string => `https://inspector2.${region}.amazonaws.com`;

/** Default service endpoint. */
export const DEFAULT_BASE_URL = hostFor(DEFAULT_REGION);

/** Options of one low-level request. */
interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE = [429, 500, 502, 503, 504];
const FOREIGN = "Refusing to send a request to a foreign origin";
const TOO_LARGE = "Input payload exceeds the maximum size";

/** Decodes a body, keeping non-JSON payloads as text. */
function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Promise-based delay used between retry attempts. */
const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Converts a `Retry-After` header (delta-seconds or HTTP-date) plus the
 * exponential backoff for `attempt` into a bounded delay in milliseconds.
 */
function backoffMs(attempt: number, base: number, max: number, retryAfter: string | null): number {
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    const seconds = Number(trimmed);
    if (trimmed.length > 0 && Number.isFinite(seconds)) {
      return Math.min(seconds * 1000, max);
    }
    const at = Date.parse(trimmed);
    if (Number.isFinite(at)) {
      return Math.min(Math.max(at - Date.now(), 0), max);
    }
  }
  return Math.min(base * 2 ** attempt, max);
}

/**
 * Client for the AWS Inspector2 API.
 *
 * Transport concerns (origin locking, header validation, payload
 * sanitisation, timeouts, abort signals, retry with backoff, single-flight
 * credential refresh) live in one place so each endpoint method stays a thin,
 * typed wrapper.
 */
export class Inspector2Client {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenSource: TokenSource | null;

  static {
    const proto = Inspector2Client.prototype as unknown as Record<
      string,
      (input?: JsonObject, options?: RequestOptions) => Promise<unknown>
    >;
    for (const [name, method, path, mode] of ROUTES) {
      proto[name] = function (
        this: Inspector2Client,
        input?: JsonObject,
        options?: RequestOptions
      ): Promise<unknown> {
        return this.dispatch(name, method, path, mode, input, options);
      };
    }
  }

  constructor(config: Inspector2ClientConfig = {}) {
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? hostFor(config.region ?? DEFAULT_REGION));
    this.defaultHeaders = { Accept: "application/json" };
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
      this.defaultHeaders[name] = value;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseMs = config.retryBaseMs ?? 50;
    this.maxRetryDelayMs = config.maxRetryDelayMs ?? 2_000;
    this.signal = config.signal;
    this.tokenSource = config.tokenSource ?? null;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    const url = new URL(appendQuery(path, query ?? {}), base);
    if (url.origin !== base.origin) {
      throw new Error(FOREIGN);
    }
    return url.toString();
  }

  /** Maps one route-table entry onto a transport call. */
  private dispatch(
    name: string,
    method: string,
    path: string,
    mode: string,
    input?: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    const call: CallOptions = { ...(mode === "n" ? (input as RequestOptions | undefined) : options) };
    const rest: JsonObject = mode === "n" ? {} : { ...input };
    if (mode.includes("p")) {
      const params: Record<string, string | number | boolean> = {};
      for (const token of path.match(/\{[^}]+\}/g) ?? []) {
        const key = token.slice(1, -1);
        const value = rest[key];
        if (value !== undefined) {
          params[key] = value as string | number | boolean;
          delete rest[key];
        }
      }
      call.pathParams = params;
    }
    if (mode === "q" || mode === "pq") {
      call.query = rest as QueryParams;
    } else if (mode === "g") {
      call.query = {
        maxResults: rest.maxResults as number | undefined,
        nextToken: rest.nextToken as string | undefined,
      };
      delete rest.maxResults;
      delete rest.nextToken;
    }
    if (mode === "b" || mode === "pb") {
      call.body = rest;
    }
    return this.request(method, operationIdOf(name), path, call);
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const hashAt = template.indexOf("#");
    const query: QueryParams = { ...options.query };
    if (hashAt >= 0) {
      for (const key of template.slice(hashAt + 1).split("&")) {
        if (query[key] === undefined || query[key] === null) {
          throw new Error(`Missing required query parameter: ${key}`);
        }
      }
    }
    const url = this.buildUrl(
      fillPath(hashAt < 0 ? template : template.slice(0, hashAt), options.pathParams ?? {}),
      query
    );
    const safeBody = options.body === undefined ? undefined : sanitizeJson(options.body);
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    if (payload !== undefined && payload.length > MAX_INPUT_BYTES) {
      throw new Error(TOO_LARGE);
    }
    const external = options.signal ?? this.signal;
    const aborted = (): Error =>
      new Error(redactSecrets(`${operationId} request aborted by the caller`));

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (external !== undefined && external.aborted) {
        throw aborted();
      }
      const headers = new Headers(this.defaultHeaders);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        assertSafeHeader(key, value);
        headers.set(key, value);
      }
      if (this.tokenSource !== null) {
        headers.set("Authorization", `Bearer ${await this.tokenSource.getToken()}`);
      }

      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
      } catch (error) {
        if (external !== undefined && external.aborted) {
          throw aborted();
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryBaseMs, this.maxRetryDelayMs, null));
          continue;
        }
        const detail = error instanceof Error ? error.message : String(error);
        const reason = timedOut ? `timed out after ${this.timeoutMs}ms (${detail})` : detail;
        throw new Error(redactSecrets(`${operationId} request failed: ${reason}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }

      const text = await response.text();

      if (response.status === 401 && this.tokenSource !== null && attempt < this.maxRetries) {
        this.tokenSource.invalidate();
        await sleep(backoffMs(attempt, this.retryBaseMs, this.maxRetryDelayMs, null));
        continue;
      }
      if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
        await sleep(
          backoffMs(attempt, this.retryBaseMs, this.maxRetryDelayMs, response.headers.get("Retry-After"))
        );
        continue;
      }
      if (!response.ok) {
        throw new Inspector2ApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parseJson(text)
        );
      }
      const data = parseJson(text);
      if (typeof data === "string") {
        throw new Error(`${operationId} returned a malformed JSON response`);
      }
      return data as T;
    }
    throw new Error(redactSecrets(`${operationId} exhausted all retry attempts`));
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: Inspector2ClientConfig = {}): Inspector2Client {
  return new Inspector2Client(config);
}
/**
 * Merge of the typed operation surface into {@link Inspector2Client}.
 *
 * The class installs one method per route at runtime; this interface merge
 * gives those methods their static types without duplicating the route table.
 */
import type { Inspector2Surface } from "./surface";

export interface Inspector2Client extends Inspector2Surface {}
