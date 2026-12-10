/**
 * Zero-dependency TypeScript SDK for the OpenAPI Generator Online API
 * (`apisguru-apis-openapi-generator.tech-6.5.0-openapi`).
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
  { method: "GET", path: "/api/gen/clients", operationId: "clientOptions" },
  { method: "GET", path: "/api/gen/clients/{language}", operationId: "getClientOptions" },
  { method: "POST", path: "/api/gen/clients/{language}", operationId: "generateClient" },
  { method: "GET", path: "/api/gen/download/{fileId}", operationId: "downloadFile" },
  { method: "GET", path: "/api/gen/servers", operationId: "serverOptions" },
  { method: "GET", path: "/api/gen/servers/{framework}", operationId: "getServerOptions" },
  { method: "POST", path: "/api/gen/servers/{framework}", operationId: "generateServerForLanguage" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Opaque predicate describing how an authorization value is matched to a URL. */
export type PredicateOfURL = Record<string, unknown>;

/** Opaque JVM URL stream handler descriptor returned by the generator. */
export type URLStreamHandler = Record<string, unknown>;

/** Authorization value applied while fetching a remote specification. */
export interface AuthorizationValue {
  readonly keyName?: string;
  readonly type?: string;
  readonly urlMatcher?: PredicateOfURL;
  readonly value?: string;
}

/** One command-line option of a generator. */
export interface CliOption {
  readonly default?: string;
  readonly description?: string;
  readonly enum?: Record<string, string>;
  readonly opt?: string;
  readonly optValue?: string;
  readonly type?: string;
}

/** Input payload accepted by both generator POST operations. */
export interface GeneratorInput {
  readonly authorizationValue?: AuthorizationValue;
  readonly openAPIUrl?: string;
  readonly options?: Record<string, string>;
  readonly spec?: Record<string, unknown>;
}

/** Download receipt returned after a successful generation request. */
export interface ResponseCode {
  readonly code?: string;
  readonly link?: string;
}

/** Constructor options for {@link OpenApiGeneratorClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI document server. */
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

const DEFAULT_BASE_URL = "https://api.openapi-generator.tech";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the OpenAPI Generator Online API.
 *
 * @example
 * const client = new OpenApiGeneratorClient();
 * const languages = await client.clientOptions();
 */
export class OpenApiGeneratorClient {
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
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}): URL {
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
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `GET /api/gen/clients` — languages supported by the client generator. */
  async clientOptions(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/api/gen/clients", {}, undefined, options);
  }

  /** `GET /api/gen/clients/{language}` — options for one client library. */
  async getClientOptions(
    language: string,
    options: RequestOptions = {}
  ): Promise<Record<string, CliOption>> {
    return this.request<Record<string, CliOption>>(
      "GET",
      "/api/gen/clients/{language}",
      { language },
      undefined,
      options
    );
  }

  /** `POST /api/gen/clients/{language}` — generate a client library. */
  async generateClient(
    language: string,
    body: GeneratorInput,
    options: RequestOptions = {}
  ): Promise<ResponseCode> {
    return this.request<ResponseCode>(
      "POST",
      "/api/gen/clients/{language}",
      { language },
      body,
      options
    );
  }

  /** `GET /api/gen/download/{fileId}` — download a pre-generated file. */
  async downloadFile(fileId: string, options: RequestOptions = {}): Promise<ArrayBuffer> {
    return this.requestBinary("GET", "/api/gen/download/{fileId}", { fileId }, options);
  }

  /** `GET /api/gen/servers` — languages supported by the server generator. */
  async serverOptions(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/api/gen/servers", {}, undefined, options);
  }

  /** `GET /api/gen/servers/{framework}` — options for one server framework. */
  async getServerOptions(
    framework: string,
    options: RequestOptions = {}
  ): Promise<Record<string, CliOption>> {
    return this.request<Record<string, CliOption>>(
      "GET",
      "/api/gen/servers/{framework}",
      { framework },
      undefined,
      options
    );
  }

  /** `POST /api/gen/servers/{framework}` — generate a server library. */
  async generateServerForLanguage(
    framework: string,
    body: GeneratorInput,
    options: RequestOptions = {}
  ): Promise<ResponseCode> {
    return this.request<ResponseCode>(
      "POST",
      "/api/gen/servers/{framework}",
      { framework },
      body,
      options
    );
  }

  private async send(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, pathParams);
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
        headers.set("Accept", "application/json, application/octet-stream");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseJson(text, false);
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

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, pathParams, body, options);
    const text = await response.text();
    return parseJson(text, true) as T;
  }

  private async requestBinary(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<ArrayBuffer> {
    const response = await this.send(method, path, pathParams, undefined, options);
    return response.arrayBuffer();
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OpenApiGeneratorClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenApiGeneratorClient {
  return new OpenApiGeneratorClient(options);
}
