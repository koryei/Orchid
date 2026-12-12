/**
 * Shared request pipeline for table-driven Azure resource-provider SDKs.
 *
 * A package only declares its route table and its auth/header defaults; the
 * same-origin URL builder, the header sanitizer, the JSON body parser, the
 * timeout/abort wiring and the `Retry-After`-aware retry loop live here so
 * every generated package keeps only its own endpoint table.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Path parameter value accepted by a templated route. */
export type TransportPathValue = string | number | boolean;

/** Minimal fetch signature the transport depends on (Web Standard subset). */
export type TransportFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Configuration shared by every generated direct client. */
export interface DirectClientConfig {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly accessToken?: string | (() => string | Promise<string>);
  readonly headers?: Readonly<Record<string, string>>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: TransportFetch;
}

/** Per-call options accepted by every generated method. */
export interface DirectCallOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Envelope returned by the transport for a successful response. */
export interface DirectResponse {
  readonly status: number;
  readonly data: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class DirectApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Statuses worth retrying: throttling plus transient gateway failures. */
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Rejects CRLF-smuggled header values. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** URL-encodes one path segment, rejecting traversal and separators. */
export function sanitizePathParam(value: TransportPathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\0")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Expands `{name}` placeholders of a route template with sanitized values. */
export function expandTemplate(template: string, pathParams: Readonly<Record<string, TransportPathValue>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = Object.prototype.hasOwnProperty.call(pathParams, key) ? pathParams[key] : undefined;
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
}

/** Builds a same-origin URL for a known endpoint path template. */
export function buildOriginUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Readonly<Record<string, TransportPathValue>> = {}
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = expandTemplate(pathTemplate, pathParams);
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Parses a JSON body, keeping raw text for non-JSON error payloads. */
function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new DirectApiError("Malformed JSON response", status, text);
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
export function directRetryDelay(baseDelayMs: number, attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Resolves a bearer token that may be a plain string or a lazy provider. */
async function resolveToken(token: DirectClientConfig["accessToken"]): Promise<string | undefined> {
  if (typeof token === "function") {
    return await token();
  }
  return token;
}

/** Executes one HTTP call with timeout, abort forwarding and bounded retries. */
export async function sendDirectRequest(
  config: DirectClientConfig,
  method: string,
  path: string,
  pathParams: Readonly<Record<string, TransportPathValue>>,
  body: unknown,
  options: DirectCallOptions = {}
): Promise<DirectResponse> {
  const url = buildOriginUrl(config.baseUrl, path, pathParams);
  url.searchParams.set("api-version", options.apiVersion ?? config.apiVersion);
  const fetchFn = config.fetch ?? globalThis.fetch;
  const timeoutMs = config.timeoutMs ?? 15_000;
  const maxRetries = config.maxRetries ?? 2;
  const baseDelayMs = config.baseDelayMs ?? 50;
  const hasBody = body !== undefined;
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (hasBody) {
        headers.set("Content-Type", "application/json");
      }
      const token = await resolveToken(config.accessToken);
      if (token) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
      }

      const response = await fetchFn(url, {
        method,
        headers,
        body: hasBody ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text(), response.ok, response.status);

      if (response.ok) {
        return { status: response.status, data: parsed };
      }
      if (RETRYABLE.has(response.status) && attempt < maxRetries) {
        await sleep(directRetryDelay(baseDelayMs, attempt, response.headers.get("Retry-After")));
        continue;
      }
      throw new DirectApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    } catch (error) {
      if (error instanceof DirectApiError) {
        throw error;
      }
      lastError = error;
      if (attempt < maxRetries) {
        await sleep(baseDelayMs * (attempt + 1));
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
  throw new Error(`Request failed: ${method} ${path}`);
}
