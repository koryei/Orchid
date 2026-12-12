/**
 * Shared ARM request engine for Azure consumption-style SDKs.
 *
 * One origin-locked URL builder plus one retrying `fetch` call with
 * per-attempt timeouts, `Retry-After`-aware backoff, JSON parsing and the
 * scope-aware path expansion used by ARM `/{scope}/...` routes.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The module is self-contained so a package can import it without pulling the
 * whole `@factory/core` surface into its bundle.
 */

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the engine depends on (Web Standard subset). */
export type KitFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Everything one request needs besides the method, path and payload. */
export interface RequestEngineConfig {
  readonly baseUrl: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly accessToken?: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: KitFetch;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ArmApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Rejects header values carrying CRLF, which would split the header block. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encodes one path segment, rejecting empty, CRLF-bearing and dot values. */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Encodes an ARM `scope`, keeping its slashes while encoding each segment. */
export function encodeScope(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const parts = trimmed.split("/");
  for (const part of parts) {
    if (part.length === 0 || part === "." || part === "..") {
      throw new Error(`Invalid path segment in ${label}`);
    }
  }
  return parts.map((part) => encodeURIComponent(part)).join("/");
}

/** Substitutes `{placeholders}`; `scope` keeps its slashes, others do not. */
export function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const raw = values[key];
    if (raw === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return key === "scope" ? encodeScope(raw, key) : encodeSegment(raw, key);
  });
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Builds a same-origin URL for a known endpoint path. */
export function buildUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Decodes a response body, preserving non-JSON payloads as text. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ArmApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function retryDelay(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Sends one request, retrying throttled or transient failures, and returns the
 * parsed JSON body (`undefined` for an empty response).
 */
export async function sendRequest<T>(
  config: RequestEngineConfig,
  method: string,
  path: string,
  query: Record<string, QueryValue>,
  body: unknown,
  signal?: AbortSignal
): Promise<T> {
  const url = buildUrl(config.baseUrl, path, query);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(config.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (config.accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(config.accessToken)}`);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }

      const response = await config.fetchFn(url, init);
      const parsed = parseBody(await response.text(), response.ok);

      if (response.ok) {
        return parsed as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < config.maxRetries) {
        await sleep(retryDelay(response.headers.get("Retry-After"), attempt, config.baseDelayMs));
        continue;
      }
      throw new ArmApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    } catch (error) {
      if (error instanceof ArmApiError) {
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
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error(`Request failed: ${method} ${path}`);
}
