/**
 * Zero-dependency TypeScript SDK for the MailboxValidator Email Validation API
 * (`apisguru-apis-mailboxvalidator.com-validation-0.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/validation/single", operationId: "singleValidation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response format supported by the Single Validation API. */
export type ValidationFormat = "json" | "xml";

/** Parameters of `GET /v1/validation/single`. */
export interface SingleValidationParams {
  /** The email address to be validated. */
  readonly email: string;
  /** API key. */
  readonly key: string;
  /** Return the result in json (default) or xml format. */
  readonly format?: ValidationFormat;
}

/**
 * Validation result for one email address.
 *
 * The API answers with camelCase keys when `format=json` is used and with
 * snake_case keys (as documented by the OpenAPI examples) otherwise, so both
 * spellings are modelled.
 */
export interface SingleValidationResult {
  readonly emailAddress?: string;
  readonly email_address?: string;
  readonly domain?: string;
  readonly isFree?: string;
  readonly is_free?: string;
  readonly isSyntax?: string;
  readonly is_syntax?: string;
  readonly isDomain?: string;
  readonly is_domain?: string;
  readonly isSmtp?: string;
  readonly is_smtp?: string;
  readonly isVerified?: string;
  readonly is_verified?: string;
  readonly isServerDown?: string;
  readonly is_server_down?: string;
  readonly isGreylisted?: string;
  readonly is_greylisted?: string;
  readonly isDisposable?: string;
  readonly is_disposable?: string;
  readonly isSuppressed?: string;
  readonly is_suppressed?: string;
  readonly isRole?: string;
  readonly is_role?: string;
  readonly isHighRisk?: string;
  readonly is_high_risk?: string;
  readonly isCatchall?: string;
  readonly is_catchall?: string;
  readonly mailboxvalidatorScore?: string;
  readonly mailboxvalidator_score?: string;
  readonly timeTaken?: number;
  readonly time_taken?: number;
  readonly status?: string;
  readonly creditsAvailable?: string;
  readonly credits_available?: string;
  readonly errorCode?: string;
  readonly error_code?: string;
  readonly errorMessage?: string;
  readonly error_message?: string;
}

/**
 * Response of `GET /v1/validation/single`: a decoded JSON object, or the raw
 * XML document when `format=xml` is requested.
 */
export type SingleValidationResponse = SingleValidationResult | string;

/** Constructor options for {@link MailboxValidatorClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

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

const DEFAULT_BASE_URL = "https://api.mailboxvalidator.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const EMAIL_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeEmail(email: string): string {
  const trimmed = email.trim();
  if (trimmed.length > 320 || !EMAIL_PATTERN.test(trimmed) || trimmed.includes("..")) {
    throw new Error(`Invalid email address: ${email}`);
  }
  return trimmed;
}

function sanitizeApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length === 0) {
    throw new Error("API key must not be empty");
  }
  return sanitizeHeaderValue(trimmed);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("xml")) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the MailboxValidator Email Validation API.
 *
 * @example
 * const client = new MailboxValidatorClient();
 * const result = await client.singleValidation({ email: "foo@example.com", key });
 */
export class MailboxValidatorClient {
  readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /v1/validation/single` — validate one email address and return every
   * validation flag plus the MailboxValidator score.
   */
  async singleValidation(
    params: SingleValidationParams,
    options: RequestOptions = {}
  ): Promise<SingleValidationResponse> {
    const email = sanitizeEmail(params.email);
    const key = sanitizeApiKey(params.key);
    return this.request<SingleValidationResponse>(
      "GET",
      "/v1/validation/single",
      { email, key, format: params.format },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, {}, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [headerName, headerValue] of Object.entries(this.headers)) {
          headers.set(headerName, sanitizeHeaderValue(headerValue));
        }
        headers.set("Accept", "application/json");
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, contentType);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new MailboxValidatorClient(options)`. */
export function createClient(options: ClientOptions = {}): MailboxValidatorClient {
  return new MailboxValidatorClient(options);
}
