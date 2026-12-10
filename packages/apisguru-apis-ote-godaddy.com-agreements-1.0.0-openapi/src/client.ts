/**
 * Zero-dependency TypeScript SDK for the GoDaddy Legal Agreements API
 * (`apisguru-apis-ote-godaddy.com-agreements-1.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/agreements", operationId: "get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A legal agreement document. */
export interface LegalAgreement {
  readonly agreementKey: string;
  readonly title: string;
  readonly content: string;
  readonly url?: string;
}

/** Error detail for one field of a request. */
export interface ErrorField {
  readonly path: string;
  readonly code: string;
  readonly message?: string;
  readonly pathRelated?: string;
}

/** Standard error payload returned by the API. */
export interface ErrorBody {
  readonly code: string;
  readonly message?: string;
  readonly fields?: readonly ErrorField[];
}

/** Rate-limit error payload returned with HTTP 429. */
export interface ErrorLimitBody extends ErrorBody {
  readonly retryAfterSec: number;
}

/** Parameters of `GET /v1/agreements`. */
export interface GetAgreementsParams {
  /** Keys of the agreements whose details are retrieved (required). */
  readonly keys: readonly string[];
  /** PrivateLabelId to operate as, if different from the JWT. */
  readonly privateLabelId?: number;
  /** Market identifier used to translate agreements, defaults to `en-US`. */
  readonly marketId?: string;
}

/** Constructor options for {@link AgreementsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MARKET_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeKey(key: string): string {
  const raw = key.trim();
  if (raw.length === 0) {
    throw new Error("Agreement key must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in agreement key");
  }
  return raw;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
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

/**
 * Typed client for the GoDaddy Legal Agreements API.
 *
 * @example
 * const client = new AgreementsClient({ apiKey: process.env.GODADDY_TOKEN });
 * const agreements = await client.getAgreements({ keys: ["privacy", "tos"] });
 */
export class AgreementsClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /** `GET /v1/agreements` — retrieve legal agreements for the provided keys. */
  async getAgreements(
    params: GetAgreementsParams,
    options: RequestOptions = {}
  ): Promise<LegalAgreement[]> {
    if (params.keys.length === 0) {
      throw new Error("At least one agreement key is required");
    }
    const keys = params.keys.map(sanitizeKey);
    const extra: Record<string, string> = {};
    if (params.privateLabelId !== undefined) {
      if (!Number.isInteger(params.privateLabelId)) {
        throw new Error("privateLabelId must be an integer");
      }
      extra["X-Private-Label-Id"] = String(params.privateLabelId);
    }
    if (params.marketId !== undefined) {
      if (!MARKET_PATTERN.test(params.marketId)) {
        throw new Error(`Invalid market id: ${params.marketId}`);
      }
      extra["X-Market-Id"] = params.marketId;
    }
    const payload = await this.request("GET", "/v1/agreements", { keys: keys.join(",") }, extra, options);
    if (!Array.isArray(payload)) {
      throw new ApiError("Expected an array of legal agreements", 200, payload);
    }
    return payload as LegalAgreement[];
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

/** Convenience factory mirroring `new AgreementsClient(options)`. */
export function createClient(options: ClientOptions = {}): AgreementsClient {
  return new AgreementsClient(options);
}
