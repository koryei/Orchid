/**
 * Zero-dependency TypeScript SDK for the Swagger Generator API
 * (`apisguru-apis-swagger.io-generator-2.4.31-swagger`).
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
  { method: "GET", path: "/gen/clients", operationId: "clientOptions" },
  { method: "GET", path: "/gen/clients/{language}", operationId: "getClientOptions" },
  { method: "POST", path: "/gen/clients/{language}", operationId: "generateClient" },
  { method: "GET", path: "/gen/download/{fileId}", operationId: "downloadFile" },
  { method: "GET", path: "/gen/servers", operationId: "serverOptions" },
  { method: "GET", path: "/gen/servers/{framework}", operationId: "getServerOptions" },
  { method: "POST", path: "/gen/servers/{framework}", operationId: "generateServerForLanguage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generator option metadata returned for a client language or server framework. */
export interface CliOption {
  readonly default?: string;
  readonly description?: string;
  readonly enum?: Readonly<Record<string, string>>;
  readonly optionName?: string;
  readonly type?: string;
}

/** Map of option name to {@link CliOption}. */
export type CliOptions = Readonly<Record<string, CliOption>>;

/** Authorization value forwarded to the generator. */
export interface AuthorizationValue {
  readonly keyName?: string;
  readonly type?: string;
  readonly urlMatcher?: Readonly<Record<string, never>>;
  readonly value?: string;
}

/** Security scheme definition forwarded to the generator. */
export interface SecuritySchemeDefinition {
  readonly description?: string;
  readonly type?: string;
}

/** Body accepted by the generation operations. */
export interface GeneratorInput {
  readonly authorizationValue?: AuthorizationValue;
  readonly options?: Readonly<Record<string, string>>;
  readonly securityDefinition?: SecuritySchemeDefinition;
  readonly spec?: Readonly<Record<string, unknown>>;
  readonly swaggerUrl?: string;
  readonly usingFlattenSpec?: boolean;
}

/** Result of a generation request: a one-shot download code and link. */
export interface ResponseCode {
  readonly code?: string;
  readonly link?: string;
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

const DEFAULT_BASE_URL = "https://generator.swagger.io/api";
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

/** Percent-encode a single path segment, rejecting traversal sequences. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Swagger Generator API.
 *
 * @example
 * const client = new OrchidClient();
 * const languages = await client.clientOptions();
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

  /** `GET /gen/clients` — languages supported by the client generator. */
  async clientOptions(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/gen/clients", undefined, options);
  }

  /** `GET /gen/clients/{language}` — options for a client library. */
  async getClientOptions(language: string, options: RequestOptions = {}): Promise<CliOptions> {
    return this.request<CliOptions>("GET", `/gen/clients/${segment(language)}`, undefined, options);
  }

  /** `POST /gen/clients/{language}` — generate a client library. */
  async generateClient(
    language: string,
    body: GeneratorInput,
    options: RequestOptions = {}
  ): Promise<ResponseCode> {
    return this.request<ResponseCode>("POST", `/gen/clients/${segment(language)}`, body, options);
  }

  /** `GET /gen/download/{fileId}` — download a pre-generated file. */
  async downloadFile(fileId: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", `/gen/download/${segment(fileId)}`, undefined, options);
  }

  /** `GET /gen/servers` — languages supported by the server generator. */
  async serverOptions(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/gen/servers", undefined, options);
  }

  /** `GET /gen/servers/{framework}` — options for a server framework. */
  async getServerOptions(framework: string, options: RequestOptions = {}): Promise<CliOptions> {
    return this.request<CliOptions>("GET", `/gen/servers/${segment(framework)}`, undefined, options);
  }

  /** `POST /gen/servers/{framework}` — generate a server library. */
  async generateServerForLanguage(
    framework: string,
    body: GeneratorInput,
    options: RequestOptions = {}
  ): Promise<ResponseCode> {
    return this.request<ResponseCode>("POST", `/gen/servers/${segment(framework)}`, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
