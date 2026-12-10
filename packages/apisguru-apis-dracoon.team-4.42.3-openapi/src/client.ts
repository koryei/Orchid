/**
 * Zero-dependency TypeScript SDK for the DRACOON API
 * (`apisguru-apis-dracoon.team-4.42.3-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS } from "./endpoints.generated";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API root (OpenAPI `servers[0].url` is `/api`). */
export const DEFAULT_BASE_URL = "https://dracoon.team/api";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

const BY_OPERATION_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Look up one operation by its OpenAPI `operationId`. */
export function getEndpoint(operationId: string): EndpointSpec {
  const endpoint = BY_OPERATION_ID.get(operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string | number>;

/** Input accepted by {@link OrchidClient.call}. */
export interface CallInput {
  /** Path template variables, e.g. `{ room_id: 42 }`. */
  path?: PathParams;
  /** Query-string parameters (skipped when `null`/`undefined`/empty). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Per-call headers merged over the client headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** User session token sent as `X-Sds-Auth-Token`. */
  token?: string;
  /** Service token sent as `X-Sds-Service-Token`. */
  serviceToken?: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

function sanitizeHeader(value: string): string {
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
  if (contentType.includes("json") || /^[[{]/.test(text.trim())) {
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

/** Typed client for the DRACOON API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly serviceToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = options.token;
    this.serviceToken = options.serviceToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Substitute path variables and serialize query parameters into a URL. */
  buildUrl(template: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const relative = template.startsWith("/") ? template : `/${template}`;
    const resolved = relative.replace(PATH_PARAM, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (typeof value === "string" && /[{}]/.test(value)) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (/\{|\}/.test(resolved)) {
      throw new Error(`Unresolved path template: ${template}`);
    }
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Illegal query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one operation by `operationId` with path/query/body input. */
  async call<T = unknown>(operationId: string, input: CallInput = {}): Promise<T> {
    return this.dispatch<T>(getEndpoint(operationId), input);
  }

  /** Invoke an explicit endpoint descriptor. */
  async dispatch<T = unknown>(endpoint: EndpointSpec, input: CallInput = {}): Promise<T> {
    const url = this.buildUrl(endpoint.path, input.path, input.query);
    return this.send<T>(endpoint.method, url, endpoint.path, input);
  }

  private async send<T>(
    method: string,
    url: URL,
    pathTemplate: string,
    input: CallInput
  ): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...input.headers })) {
          headers.set(key, sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("X-Sds-Auth-Token", sanitizeHeader(this.token));
        }
        if (this.serviceToken !== undefined) {
          headers.set("X-Sds-Service-Token", sanitizeHeader(this.serviceToken));
        }

        let body: string | undefined;
        if (input.body !== undefined) {
          body = JSON.stringify(input.body);
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
