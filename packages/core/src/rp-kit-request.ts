/**
 * Request engine shared by generated resource-provider SDKs: one retrying
 * `fetch` call with per-attempt timeouts, `Retry-After`-aware backoff, JSON
 * parsing and secret redaction.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  rpKitAssertSafeJson,
  rpKitRedactSecret,
  rpKitSanitizeHeaderName,
  rpKitSanitizeHeaderValue,
} from "./rp-kit-hardening";

/** Value accepted as a query-string parameter. */
export type RpKitQueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the engine depends on (Web Standard subset). */
export type RpKitFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Error thrown for non-2xx responses or malformed payloads. */
export class RpKitApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** One fully-resolved HTTP call. */
export interface RpKitRequest {
  readonly url: URL;
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly accessToken: string | undefined;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetchFn: RpKitFetch;
  readonly signal?: AbortSignal;
}

const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, secret: string | undefined): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new RpKitApiError("Malformed JSON response", 200, rpKitRedactSecret(text, secret));
    }
    return rpKitRedactSecret(text, secret);
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const seconds = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

function safeMessage(error: unknown, secret: string | undefined): string {
  const raw = error instanceof Error ? error.message : "Request failed";
  return rpKitRedactSecret(raw, secret);
}

/**
 * Sends one request, retrying throttled or transient failures, and returns the
 * parsed JSON body (`undefined` for an empty response).
 */
export async function rpKitRequest(request: RpKitRequest): Promise<unknown> {
  const { url, method, path, body, headers: extraHeaders, accessToken, timeoutMs, maxRetries, baseDelayMs } = request;
  const fetchFn = request.fetchFn;
  const signal = request.signal;
  if (body !== undefined) {
    rpKitAssertSafeJson(body);
  }
  if (signal?.aborted === true) {
    throw new Error(`Request aborted: ${method} ${path}`);
  }

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(rpKitSanitizeHeaderName(key), rpKitSanitizeHeaderValue(value, key));
      }
      headers.set("Accept", "application/json");
      if (accessToken !== undefined) {
        headers.set("Authorization", `Bearer ${rpKitSanitizeHeaderValue(accessToken, "Authorization")}`);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(body);
      }

      const response = await fetchFn(url, init);
      const parsed = parseBody(await response.text(), response.ok, accessToken);

      if (response.ok) {
        return parsed;
      }
      if (RETRYABLE.has(response.status) && attempt < maxRetries) {
        await sleep(retryDelay(response, attempt, baseDelayMs));
        continue;
      }
      throw new RpKitApiError(
        rpKitRedactSecret(`HTTP ${response.status} for ${method} ${path}`, accessToken),
        response.status,
        parsed
      );
    } catch (error) {
      if (error instanceof RpKitApiError) {
        throw error;
      }
      if (attempt < maxRetries) {
        await sleep(baseDelayMs * (attempt + 1));
        continue;
      }
      throw new Error(safeMessage(error, accessToken));
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  throw new Error(`Request failed: ${method} ${path}`);
}

/** Builds a same-origin URL for a known endpoint path and query bag. */
export function rpKitBuildUrl(
  baseUrl: string,
  origin: string,
  safePath: string,
  query?: Record<string, RpKitQueryValue>
): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = safePath.startsWith("/") ? safePath : `/${safePath}`;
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
