/**
 * Transport of the Virtual Network Gateway SDK: one generic request loop that
 * handles URL building, bearer auth, retries, timeouts and abort forwarding.
 */
import { ApiError, type FetchLike, type PathArgs, type QueryValue } from "./types";

/** Statuses worth retrying: throttling plus transient server failures. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Response decoding mode of an operation. */
export type BodyMode = "json" | "text";

/** Everything the request loop needs from a client instance. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly token: string | undefined;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: FetchLike;
}

/** One outgoing call. */
export interface CallSpec {
  readonly method: string;
  readonly template: string;
  readonly pathArgs: PathArgs;
  readonly query: Record<string, QueryValue>;
  readonly body: unknown;
  readonly signal?: AbortSignal;
  readonly mode?: BodyMode;
}

/** Rejects header values carrying CRLF, which would split the header block. */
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

/** Substitutes `{name}` tokens of a path template, rejecting unknown values. */
export function fillPath(template: string, args: PathArgs): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = args[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodeURIComponent(value);
  });
}

/** Decodes a response body, keeping non-JSON payloads as text when allowed. */
export function parseBody(text: string, ok: boolean, mode: BodyMode): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (mode === "text") {
      return text;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Builds a same-origin URL for a known endpoint path (SSRF guard). */
export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const origin = new URL(base).origin;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Bounded backoff honouring a `Retry-After` header. */
export function retryDelay(retryAfterHeader: string | null, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Runs one call with timeout, retry and abort forwarding. */
export async function send<T>(config: TransportConfig, call: CallSpec): Promise<T> {
  const path = fillPath(call.template, call.pathArgs);
  const url = buildUrl(config.baseUrl, path, { ...call.query, "api-version": config.apiVersion });
  const payload = call.body === undefined ? undefined : JSON.stringify(call.body);
  const mode: BodyMode = call.mode ?? "json";

  for (let attempt = 0; ; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    call.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(config.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (config.token !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(config.token)}`);
      }

      const response = await config.fetchFn(url, {
        method: call.method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text, response.ok, mode);

      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(retryDelay(response.headers.get("Retry-After"), attempt, config.baseDelayMs));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${call.method} ${path}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      if (attempt >= config.maxRetries) {
        throw error;
      }
      await sleep(config.baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
      call.signal?.removeEventListener("abort", forwardAbort);
    }
  }
}
