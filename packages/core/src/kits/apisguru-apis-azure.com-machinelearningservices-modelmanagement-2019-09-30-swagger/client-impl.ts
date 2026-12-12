/**
 * Request engine of the Azure Machine Learning Model Management SDK:
 * origin-pinned URL building, workspace scope expansion, traversal and
 * pollution guards, bounded retries with `Retry-After` backoff, per-attempt
 * timeouts and abort forwarding.
 */
import type { ClientOptions, RequestOptions, ScopeParams } from "./params";
import type { FetchLike, QueryValue } from "./types";
import {
  MAX_QUERY_PARAMS,
  SecurityError,
  assertHeaderName,
  assertHeaderSafe,
  assertSafeJson,
  assertSafeKey,
  encodeSegment,
  hasControlChars,
  redact,
} from "./guards";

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

const DEFAULT_BASE_URL = "https://azure.local";
const PREFIX = "/modelmanagement/v1.0/subscriptions";
const PROVIDER = "/providers/Microsoft.MachineLearningServices/workspaces";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Sleep that rejects as soon as the caller aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError(signal));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  if (ok) {
    assertSafeJson(parsed);
  }
  return parsed;
}

/** Validate a base URL: http(s) only, no credentials, no CRLF. */
function normalizeBase(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    throw new SecurityError("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SecurityError("Base URL must not embed credentials");
  }
  if (hasControlChars(base)) {
    throw new SecurityError("Invalid CRLF sequence in base URL");
  }
  return base;
}

/** Reject a relative path that tries to climb out of the API root. */
function assertSafePath(path: string): string {
  if (hasControlChars(path) || path.includes("\\") || path.includes("//")) {
    throw new SecurityError("Unsafe request path rejected");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === ".." || segment.toLowerCase().includes("%2e")) {
      throw new SecurityError("Unsafe request path rejected");
    }
  }
  return path;
}

/**
 * Typed client for the Azure Machine Learning Model Management Service.
 *
 * Every path parameter is encoded and checked for traversal, every header for
 * CRLF injection, and every payload for prototype pollution.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroup: "rg", workspace: "ws" });
 * const models = await client.listModels({});
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroup: string | undefined;
  readonly workspace: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBase(options.baseUrl ?? DEFAULT_BASE_URL);
    this.subscriptionId = options.subscriptionId;
    this.resourceGroup = options.resourceGroup;
    this.workspace = options.workspace;
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[assertHeaderName(name)] = assertHeaderSafe(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 5_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl;
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    const entries = Object.entries(query ?? {});
    if (entries.length > MAX_QUERY_PARAMS) {
      throw new SecurityError("Too many query parameters");
    }
    for (const [key, value] of entries) {
      assertSafeKey(key);
      if (hasControlChars(key)) {
        throw new SecurityError("Invalid CRLF sequence in query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertHeaderSafe(String(value), "query parameter"));
      }
    }
    return url;
  }

  private required(value: string | undefined, fallback: string | undefined, label: string): string {
    const resolved = value ?? fallback;
    if (!resolved) {
      throw new Error(`Missing required path parameter: ${label}`);
    }
    return resolved;
  }

  /** Workspace-scoped path prefix for one operation. */
  scopePath(scope: ScopeParams = {}): string {
    const sub = this.required(scope.subscriptionId, this.subscriptionId, "subscriptionId");
    const rg = this.required(scope.resourceGroup, this.resourceGroup, "resourceGroup");
    const ws = this.required(scope.workspace, this.workspace, "workspace");
    return `${PREFIX}/${encodeSegment(sub)}/resourceGroups/${encodeSegment(rg)}${PROVIDER}/${encodeSegment(ws)}`;
  }

  /** Perform one request against a workspace-relative route. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    contentType = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const callerSignal = options.signal;
    if (callerSignal?.aborted) {
      throw abortError(callerSignal);
    }
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(new Error(`Request timed out after ${this.timeoutMs}ms`)),
        this.timeoutMs
      );
      const forwardAbort = (): void => controller.abort(abortError(callerSignal as AbortSignal));
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      let retryDelay: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertHeaderSafe(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          retryDelay = this.retryDelay(response, attempt);
        } else {
          throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw abortError(callerSignal);
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        retryDelay = this.backoff(attempt);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
      if (retryDelay !== null) {
        await sleep(retryDelay, callerSignal);
      }
    }
  }

  private backoff(attempt: number): number {
    const exponential = this.baseDelayMs * 2 ** attempt;
    return Math.min(exponential, this.maxDelayMs);
  }

  /** Delay for a retryable response, honouring `Retry-After` seconds or HTTP-date. */
  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null && header.trim() !== "") {
      const trimmed = header.trim();
      const seconds = Number(trimmed);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxDelayMs);
      }
      const date = Date.parse(trimmed);
      if (!Number.isNaN(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.maxDelayMs);
      }
    }
    return this.backoff(attempt);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
