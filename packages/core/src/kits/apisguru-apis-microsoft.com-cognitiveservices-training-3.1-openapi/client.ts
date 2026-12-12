/**
 * Request engine for the Microsoft Custom Vision Training SDK.
 *
 * Holds the origin-locked URL builder, the retrying `invoke` pipeline and the
 * single-flight credential refresh shared by every generated operation method.
 */
import {
  ApiError,
  assertSafeJson,
  isRawBody,
  parseBody,
  redactSecrets,
  redactValue,
  sanitizeHeader,
  sanitizeHeaderName,
  sanitizePathParam,
  sanitizeQueryKey,
  sanitizeQueryValue,
  sleep,
} from "./guards";
import type { ClientOptions, FetchLike, QueryBag, QueryValue, RequestOptions, TokenProvider } from "./types";

/** Service root of the OpenAPI document. */
export const DEFAULT_BASE_URL =
  "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.1/training";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/**
 * Typed client for the Custom Vision Training API v3.1.
 *
 * Every path parameter, query key/value, header and JSON body is validated
 * before it can reach the network, and credentials are refreshed once from a
 * single shared promise so concurrent `401`s never stampede the token endpoint.
 */
export class TrainingClient {
  readonly baseUrl: string;
  private headers: Record<string, string>;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(key)] = value;
    }
    if (options.apiKey) {
      headers["Training-Key"] = options.apiKey;
    }
    this.headers = headers;
    this.tokenProvider = options.tokenProvider;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, string> = {}, query?: QueryBag): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (/[?#]/.test(resolved)) {
      throw new Error("Unsafe endpoint path");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, raw] of Object.entries(query ?? {})) {
      if (raw === undefined || raw === null || raw === "") {
        continue;
      }
      const name = sanitizeQueryKey(key);
      const entries: readonly QueryValue[] = Array.isArray(raw) ? raw : [raw as QueryValue];
      const joined = entries
        .filter((entry) => entry !== undefined && entry !== null)
        .map((entry) => String(entry))
        .join(",");
      if (joined.length === 0) {
        continue;
      }
      url.searchParams.set(name, sanitizeQueryValue(joined));
    }
    return url;
  }

  /** Execute any operation of the API by verb and templated path. */
  async invoke<T>(
    method: string,
    path: string,
    pathParams: Record<string, string> = {},
    query?: QueryBag,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    if (!isRawBody(body) && body !== undefined) {
      assertSafeJson(body);
    }
    let lastError: unknown = null;
    let refreshAttempted = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        let payload: BodyInit | undefined;
        if (isRawBody(body)) {
          payload = body;
        } else if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const secret = this.headers["Training-Key"];
        const generation = this.tokenGeneration;
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshAttempted && this.tokenProvider) {
          refreshAttempted = true;
          await this.ensureFreshToken(generation);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = typeof parsed === "string" ? parsed.slice(0, 200) : "";
        const message = redactSecrets(
          `HTTP ${response.status} for ${method} ${path}${detail ? `: ${detail}` : ""}`,
          secret
        );
        throw new ApiError(message, response.status, redactValue(parsed, secret));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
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

  /**
   * Make sure the credential observed at `generation` is refreshed exactly once
   * across concurrent callers: the first caller performs the exchange, everyone
   * else awaits the same in-flight promise or simply retries with the token the
   * winner already installed.
   */
  private async ensureFreshToken(generation: number): Promise<void> {
    if (this.refreshInFlight) {
      await this.refreshInFlight;
      return;
    }
    if (generation !== this.tokenGeneration) {
      return;
    }
    const provider = this.tokenProvider;
    if (!provider) {
      return;
    }
    this.tokenGeneration += 1;
    this.refreshInFlight = (async () => {
      try {
        const token = await provider();
        this.headers["Training-Key"] = sanitizeHeader(token);
        return token;
      } finally {
        this.refreshInFlight = null;
      }
    })();
    await this.refreshInFlight;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TrainingClient(options)`. */
export function createClient(options: ClientOptions = {}): TrainingClient {
  return new TrainingClient(options);
}
