/**
 * Request engine of the Azure Batch Management SDK: origin-pinned URL
 * building, path expansion, single-flight bearer-token coalescing, bounded
 * retries with `Retry-After` backoff, and per-attempt timeouts with abort
 * forwarding.
 */
import type { ClientOptions, RequestOptions } from "./api-params";
import { SDK_ENDPOINTS } from "./endpoints";
import type { ClientMethods } from "./methods";
import type { FetchLike, QueryValue, TokenProvider } from "./models";
import {
  MAX_RESPONSE_BYTES,
  assertHeaderName,
  assertQueryKey,
  assertQueryValue,
  assertSafeBaseUrl,
  encodePathSegment,
  redactSecrets,
  safeJsonParse,
  sanitizeHeaderValue,
  serializeJsonBody,
} from "./guards";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const MAX_RETRY_DELAY_MS = 2_000;
const REDACTED = "[REDACTED]";
const TOO_LARGE = "Response body exceeds the maximum accepted size";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterMs: number | null;

  constructor(message: string, status: number, body: unknown, retryAfterMs: number | null = null) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Fields the dispatcher understands on top of the path parameters. */
interface RequestParams {
  apiVersion?: string;
  maxresults?: number;
  select?: string;
  filter?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
  body?: unknown;
}

/** Parse a `Retry-After` header that may be delta-seconds or an HTTP date. */
export function parseRetryAfter(value: string | null): number | null {
  const text = value?.trim() ?? "";
  if (text === "") {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(text);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Expand `{name}` placeholders of a route template from the parameter object. */
function fillPath(template: string, params: object): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => encodePathSegment(values[key] ?? "", key));
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJsonParse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, REDACTED);
    }
    return redactSecrets(text);
  }
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that find the cache cold all await the same refresh
 * promise, so exactly one token request is ever in flight per client. The
 * pending slot is cleared only by the refresh that owns it, so a stale
 * rejection can never release a newer in-flight refresh.
 */
export class TokenManager {
  private readonly provider: TokenProvider | undefined;
  private readonly staticToken: string | undefined;
  private readonly ttlMs: number;
  private token: string | null = null;
  private expiresAt = 0;
  private pending: Promise<string> | null = null;
  private refreshes = 0;

  constructor(staticToken?: string, provider?: TokenProvider, ttlMs = 60_000) {
    this.staticToken = staticToken;
    this.provider = provider;
    this.ttlMs = ttlMs;
  }

  /** Number of completed provider invocations (observable for tests). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Drop the cached token so the next call re-runs the provider. */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }

  /** Return a valid token, refreshing at most once across concurrent callers. */
  async get(): Promise<string | undefined> {
    const provider = this.provider;
    if (provider === undefined) {
      return this.staticToken;
    }
    if (this.token !== null && Date.now() < this.expiresAt) {
      return this.token;
    }
    const pending = this.pending ?? (this.pending = this.refresh(provider));
    try {
      return await pending;
    } finally {
      if (this.pending === pending) {
        this.pending = null;
      }
    }
  }

  private async refresh(provider: TokenProvider): Promise<string> {
    const token = await provider();
    sanitizeHeaderValue(token);
    this.refreshes += 1;
    this.token = token;
    this.expiresAt = Date.now() + this.ttlMs;
    return token;
  }
}

/** Runtime shape of one generated operation method. */
type OperationMethod = (this: ClientBase, params?: object, options?: RequestOptions) => Promise<unknown>;

/** `BatchAccount_ListByResourceGroup` -> `batchAccountListByResourceGroup`. */
function camelCase(operationId: string): string {
  const pascal = operationId.replace(/_(\w)/g, (_match: string, next: string) => next.toUpperCase());
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/** Read a response body without buffering an unbounded stream. */
async function readBoundedText(response: Response): Promise<string> {
  const declared = Number(response.headers.get("Content-Length") ?? "");
  if (declared > MAX_RESPONSE_BYTES) {
    throw new Error(TOO_LARGE);
  }
  const text = await response.text();
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new Error(TOO_LARGE);
  }
  return text;
}

/**
 * Typed client for the Azure Batch Management API.
 *
 * The 35 operation methods are installed from the endpoint table at load time,
 * so every endpoint shares one dispatch path and the bundle stays small.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.batchAccountList({ subscriptionId: "sub" });
 */
class ClientBase {
  readonly baseUrl: string;
  readonly tokens: TokenManager;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = `${base.origin}${base.pathname}`.replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    const declared: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      declared[assertHeaderName(key)] = sanitizeHeaderValue(value);
    }
    this.headers = declared;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? MAX_RETRY_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokens = new TokenManager(options.accessToken, options.getAccessToken, options.tokenTtlMs);
    const methods = this as unknown as Record<string, OperationMethod>;
    for (const endpoint of SDK_ENDPOINTS) {
      methods[camelCase(endpoint.operationId)] = function (params?: object, callOptions?: RequestOptions) {
        return this.dispatch(endpoint.method, endpoint.path, params ?? {}, callOptions ?? {});
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const url = new URL(`${base.origin}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(assertQueryKey(key), assertQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Run one operation by id, forwarding the parsed MCP tool input. */
  call<T = unknown>(operationId: string, input: Record<string, unknown>): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.dispatch<T>(endpoint.method, endpoint.path, input, {});
  }

  /** Expand the route template, then perform the request with retries. */
  async dispatch<T>(method: string, template: string, params: object, options: RequestOptions): Promise<T> {
    const query = params as RequestParams;
    const path = fillPath(template, query);
    const url = this.buildUrl(path, {
      "api-version": query.apiVersion ?? this.apiVersion,
      maxresults: query.maxresults,
      "$select": query.select,
      "$filter": query.filter,
    });
    const extra: Record<string, string | undefined> = {
      "If-Match": query.ifMatch,
      "If-None-Match": query.ifNoneMatch,
    };
    const payload = query.body === undefined ? undefined : serializeJsonBody(query.body);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw new Error("The operation was aborted");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extra })) {
          if (value !== undefined) {
            headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        const token = await this.tokens.get();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await readBoundedText(response), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await this.retryDelay(retryAfterMs, attempt, callerSignal);
          continue;
        }
        if (response.status === 401) {
          this.tokens.invalidate();
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed, retryAfterMs);
      } catch (error) {
        if (error instanceof ApiError || callerSignal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await this.retryDelay(null, attempt, callerSignal);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Exponential backoff honouring a server supplied `Retry-After`, abort-aware. */
  private async retryDelay(retryAfterMs: number | null, attempt: number, signal?: AbortSignal): Promise<void> {
    const backoff = this.baseDelayMs * 2 ** attempt + Math.floor(Math.random() * this.baseDelayMs);
    const delay =
      retryAfterMs !== null && retryAfterMs > 0
        ? Math.min(retryAfterMs, this.maxRetryDelayMs)
        : Math.min(backoff, this.maxRetryDelayMs);
    if (signal === undefined) {
      await sleep(delay);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = (): void => {
        clearTimeout(timer);
        reject(new Error("The operation was aborted"));
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", onAbort);
        resolve();
      }, delay);
      signal.addEventListener("abort", onAbort, { once: true });
    });
  }
}

/** Typed client: the runtime base plus one method per OpenAPI operation. */
export type OrchidClient = ClientBase & ClientMethods;

/** Constructor of the typed client. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient =
  ClientBase as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
