/**
 * Zero-dependency TypeScript SDK for the VA.gov Veteran Confirmation API
 * (`apisguru-apis-va.gov-confirmation-0.0.1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  ApiErrorBody,
  AuthorizationErrorBody,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonValue,
  QueryValue,
  RequestOptions,
  VeteranStatusConfirmation,
  VeteranStatusRequest,
} from "./types";

export type {
  ApiErrorBody,
  ApiErrorDetail,
  AuthorizationErrorBody,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonValue,
  QueryValue,
  RequestOptions,
  VeteranGender,
  VeteranStatus,
  VeteranStatusConfirmation,
  VeteranStatusRequest,
} from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/status", operationId: "getVeteranStatus" },
];

/** Default API root (first server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://sandbox-api.va.gov/services/veteran_confirmation/v0";

/** Header carrying the VA Lighthouse API token. */
export const API_KEY_HEADER = "apikey";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

  /** Error envelope when the failure carried an `APIError` payload. */
  get apiError(): ApiErrorBody | undefined {
    const body = this.body;
    if (body && typeof body === "object" && "errors" in body) {
      return body as ApiErrorBody;
    }
    return undefined;
  }

  /** Error envelope when the failure carried an `AuthorizationError` payload. */
  get authorizationError(): AuthorizationErrorBody | undefined {
    const body = this.body;
    if (body && typeof body === "object" && "message" in body) {
      return body as AuthorizationErrorBody;
    }
    return undefined;
  }
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the VA.gov Veteran Confirmation API.
 *
 * @example
 * const client = new VeteranConfirmationClient({ apiKey: process.env.VA_API_KEY });
 * const result = await client.getVeteranStatus({
 *   ssn: "555-55-5555",
 *   first_name: "John",
 *   last_name: "Doe",
 *   birth_date: "1965-01-01",
 * });
 */
export class VeteranConfirmationClient {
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.includes("//") || relative.split("/").includes("..")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `POST /status` — confirm an individual's Veteran status. */
  async getVeteranStatus(
    body: VeteranStatusRequest,
    options: RequestOptions = {}
  ): Promise<VeteranStatusConfirmation> {
    return this.request<VeteranStatusConfirmation>(
      "POST",
      "/status",
      { body: { ...body } as unknown as JsonValue },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    payload: { query?: Record<string, QueryValue>; body?: JsonValue },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, payload.query);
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new VeteranConfirmationClient(options)`. */
export function createClient(options: ClientOptions = {}): VeteranConfirmationClient {
  return new VeteranConfirmationClient(options);
}
