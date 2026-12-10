/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout Utility Service.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v1";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
}

export interface CheckoutUtilityRequest {
  originDomains: string[];
}

export interface CheckoutUtilityResponse {
  originKeys?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: ReadonlyArray<SdkEndpoint> = [
  { method: "POST", path: "/originKeys", operationId: "post_originKeys" },
] as const;

const RETRYABLE = new Set([429, 502, 503, 504]);

export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  query?: Record<string, string | number | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

interface RawResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function send(
  cfg: ClientOptions,
  method: string,
  pathTemplate: string,
  opts: RequestOptions = {}
): Promise<RawResponse> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const url = buildUrl(cfg.baseUrl ?? DEFAULT_BASE_URL, pathTemplate, opts.query);
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 15_000;

  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers ?? {})) {
    headers.set(key, sanitizeHeaderValue(value));
  }
  for (const [key, value] of Object.entries(opts.headers ?? {})) {
    headers.set(key, sanitizeHeaderValue(value));
  }
  if (cfg.apiKey) {
    headers.set("X-API-Key", sanitizeHeaderValue(cfg.apiKey));
  }
  let bodyText: string | undefined;
  if (opts.body !== undefined) {
    headers.set("Content-Type", "application/json");
    bodyText = JSON.stringify(opts.body);
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(url, {
        method,
        headers,
        body: bodyText,
        signal: controller.signal,
      });
      const text = await response.text();
      if (response.ok || !RETRYABLE.has(response.status) || attempt === maxRetries) {
        return { status: response.status, ok: response.ok, headers: response.headers, text };
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
      await sleep(delay);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw error;
      }
      await sleep(baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

async function request<T>(
  cfg: ClientOptions,
  method: string,
  path: string,
  opts: RequestOptions = {}
): Promise<T> {
  const raw = await send(cfg, method, path, opts);
  const parsed = parseBody(raw.text, raw.status);
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, parsed);
  }
  return parsed as T;
}

export class CheckoutUtilityClient {
  private readonly config: ClientOptions;

  constructor(config: ClientOptions = {}) {
    this.config = config;
  }

  /** Create originKey values for one or more merchant domains (POST /originKeys). */
  createOriginKeys(payload: CheckoutUtilityRequest): Promise<CheckoutUtilityResponse> {
    if (!Array.isArray(payload.originDomains) || payload.originDomains.length === 0) {
      throw new Error("originDomains must contain at least one domain");
    }
    for (const domain of payload.originDomains) {
      sanitizeHeaderValue(domain);
    }
    return request<CheckoutUtilityResponse>(this.config, "POST", "/originKeys", {
      body: { originDomains: payload.originDomains },
      headers: { Accept: "application/json" },
    });
  }
}

export function createClient(config: ClientOptions = {}): CheckoutUtilityClient {
  return new CheckoutUtilityClient(config);
}
