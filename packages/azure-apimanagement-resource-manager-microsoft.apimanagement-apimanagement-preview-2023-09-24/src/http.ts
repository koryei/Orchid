/** Shared Web-Standards HTTP plumbing for the generated SDK client. */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Rejects header values that would smuggle a CRLF sequence. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parses a JSON body, falling back to raw text for non-JSON payloads. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Everything {@link execute} needs to perform one operation call. */
export interface ExecuteConfig {
  readonly fetchFn: FetchLike;
  readonly baseHeaders: Readonly<Record<string, string>>;
  readonly bearerToken: string | undefined;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
}

/** Options for a single request. */
export interface ExecuteOptions {
  method: string;
  url: URL;
  label: string;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Performs one request with timeout, CRLF-safe headers, and bounded retries
 * for throttling and transient server failures.
 */
export async function execute<T>(config: ExecuteConfig, options: ExecuteOptions): Promise<T> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(config.baseHeaders)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (config.bearerToken !== undefined) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${config.bearerToken}`));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        if (value !== "") {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      headers.set("Accept", "application/json");
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }

      const response = await config.fetchFn(options.url, {
        method: options.method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text(), response.ok);

      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(retryDelay(response, attempt, config.baseDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${options.label}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      lastError = error;
      if (attempt < config.maxRetries) {
        await sleep(config.baseDelayMs * (attempt + 1));
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${options.label}`);
}
