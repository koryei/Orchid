/**
 * Zero-dependency TypeScript SDK for the Swagger2OpenAPI Converter API
 * (`apisguru-apis-mermade.org.uk-openapi-converter-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/badge", operationId: "getBadge" },
  { method: "GET", path: "/convert", operationId: "convertUrl" },
  { method: "POST", path: "/convert", operationId: "convert" },
  { method: "GET", path: "/status", operationId: "getStatus" },
  { method: "GET", path: "/validate", operationId: "validateUrl" },
  { method: "POST", path: "/validate", operationId: "validate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Result of validating an OpenAPI 3.0.x definition. */
export interface ValidationResult {
  readonly openapi: string;
  readonly [key: string]: unknown;
}

/** Fields accepted by the multipart `POST /convert` operation. */
export interface ConvertBody {
  /** The text of a Swagger 2.0 definition to convert. */
  source?: string;
  /** The file to upload and convert. */
  filename?: string | Blob;
  /** When set to `"on"` the converted definition is also validated. */
  validate?: "on";
}

/** Fields accepted by the multipart `POST /validate` operation. */
export interface ValidateBody {
  /** The text of an OpenAPI 3.0.x definition to validate. */
  source?: string;
  /** The file to upload and validate. */
  filename?: string | Blob;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://mermade.org.uk/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.includes("json") || /^\s*[[{"]/.test(text);
  if (looksJson) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

function appendField(form: FormData, name: string, value: string | Blob | undefined): void {
  if (value === undefined || value === "") {
    return;
  }
  form.append(name, value);
}

/**
 * Typed client for the Swagger2OpenAPI Converter API.
 *
 * @example
 * const client = new OrchidClient();
 * const status = await client.getStatus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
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

  /** `GET /badge` — redirect to a badge svg describing a definition's validity. */
  async getBadge(url: string, options: RequestOptions = {}): Promise<Response> {
    return this.send("GET", "/badge", { url }, undefined, options);
  }

  /** `GET /convert` — convert a Swagger 2.0 definition fetched from a URL. */
  async convertUrl(url: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/convert", { url }, undefined, options);
  }

  /** `POST /convert` — convert a Swagger 2.0 definition supplied in the body. */
  async convert(body: ConvertBody, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    appendField(form, "source", body.source);
    appendField(form, "filename", body.filename);
    appendField(form, "validate", body.validate);
    return this.request<unknown>("POST", "/convert", {}, form, options);
  }

  /** `GET /status` — status of the converter API. */
  async getStatus(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/status", {}, undefined, options);
  }

  /** `GET /validate` — validate an OpenAPI 3.0.x definition fetched from a URL. */
  async validateUrl(url: string, options: RequestOptions = {}): Promise<ValidationResult> {
    return this.request<ValidationResult>("GET", "/validate", { url }, undefined, options);
  }

  /** `POST /validate` — validate an OpenAPI 3.0.x definition supplied in the body. */
  async validate(body: ValidateBody, options: RequestOptions = {}): Promise<ValidationResult> {
    const form = new FormData();
    appendField(form, "source", body.source);
    appendField(form, "filename", body.filename);
    return this.request<ValidationResult>("POST", "/validate", {}, form, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: FormData | undefined,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const contentType = response.headers.get("Content-Type") ?? "";
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(
        `HTTP ${response.status} for ${method} ${path}`,
        response.status,
        parseBody(text, contentType, false)
      );
    }
    return parseBody(text, contentType, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: FormData | undefined,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json, application/x-yaml, image/svg+xml");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          return response;
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
