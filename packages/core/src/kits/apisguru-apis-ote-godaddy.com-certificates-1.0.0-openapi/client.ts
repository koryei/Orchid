/**
 * Hardened HTTP client for the GoDaddy Certificates API.
 *
 * One generic request pipeline serves every operation: the route table in
 * `./routes` describes each endpoint as a short row and the runtime methods are
 * installed on the prototype from it. Pure Web Standards only: `fetch`, `URL`,
 * `Headers` and `AbortController`.
 */
import {
  ApiError,
  DEFAULT_BASE_URL,
  MAX_BODY_BYTES,
  RETRYABLE,
  applyQuery,
  clean,
  fillPath,
  parseBody,
  redact,
  sanitizeHeader,
  serializeBody,
  sleep,
  toApiError,
} from "./transport";
import type { ClientOptions, FetchLike, QueryValue } from "./types";
import { installRoutes, type RouteArgs } from "./routes";

/** Default headers every request carries. */
const ACCEPT = "application/json";

/**
 * Typed client for the GoDaddy Certificates API.
 *
 * @example
 * const client = new CertificatesClient({ apiKey: process.env.GODADDY_SSO_KEY });
 * const certificate = await client.certificateGet("cert-1");
 */
export class CertificatesClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    installRoutes(this, (method, template, args) => this.request(method, template, args));
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/(^|\/)\.\.?(\/|$)/.test(relative) || relative.includes("\\")) {
      throw new Error("Path traversal blocked in request path");
    }
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("SSRF blocked");
    }
    applyQuery(url, query);
    return url;
  }

  /** Execute one hardened request with retries, timeouts and redacted errors. */
  async request<T = unknown>(method: string, template: string, options: RouteArgs): Promise<T> {
    const path = fillPath(template, options.pathParams);
    const url = this.buildUrl(path, options.query);
    const bodyText = options.body === undefined ? undefined : serializeBody(options.body);
    const signal = options.signal;
    const aborted = (): boolean => signal?.aborted === true;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (aborted()) {
        throw new Error(`Aborted: ${method} ${path}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(...sanitizeHeader(key, value));
        }
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(...sanitizeHeader("Authorization", `sso-key ${this.apiKey}`));
        }
        for (const [key, value] of Object.entries(options.headers)) {
          if (value !== undefined && value.length > 0) {
            headers.set(...sanitizeHeader(key, value));
          }
        }
        headers.set("Accept", ACCEPT);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          headers.set("Content-Type", ACCEPT);
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_BODY_BYTES) {
          throw new ApiError("Response over the 1 MiB limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            retryAfter > 0 && Number.isFinite(retryAfter)
              ? Math.min(retryAfter * 1e3, 2e3)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw toApiError(response.status, method, path, parsed, this.apiKey);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (aborted()) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          error.message = redact(error.message, this.apiKey);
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
}

/** Convenience factory mirroring `new CertificatesClient(options)`. */
export function createClient(options: ClientOptions = {}): CertificatesClient {
  return new CertificatesClient(options);
}

export { ApiError, clean, redact };
