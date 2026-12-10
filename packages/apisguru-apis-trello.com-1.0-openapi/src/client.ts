import type { Api, QueryValue, RequestArgs, RequestOptions } from "./api";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import { ENDPOINT_PARAMS } from "./params";

export { SDK_ENDPOINTS };
export type { EndpointSpec, Api, QueryValue, RequestArgs, RequestOptions };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Trello application key sent as `key` when an operation requires it. */
  apiKey?: string;
  /** Trello user token sent as `token` when an operation requires it. */
  token?: string;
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

/** Shape of one operation: which parameters it declares. */
export interface EndpointShape {
  readonly path: readonly string[];
  readonly query: readonly string[];
  readonly body: boolean;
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

/** Error thrown when an operation is unknown or arguments are incomplete. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const DEFAULT_BASE_URL = "https://trello.com/1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["http:", "https:"]);
const shapeCache = new Map<string, EndpointShape>();

function splitNames(part: string | undefined): readonly string[] {
  const value = (part ?? "").replace(/^[pq]:/, "");
  return value.length === 0 ? [] : value.split(",");
}

/** Describe an operation from the generated parameter metadata. */
export function describeEndpoint(operationId: string): EndpointShape {
  const cached = shapeCache.get(operationId);
  if (cached) {
    return cached;
  }
  const raw = ENDPOINT_PARAMS[operationId];
  if (raw === undefined) {
    throw new ValidationError(`Unknown operation: ${operationId}`);
  }
  const [pathPart, queryPart, bodyPart] = raw.split("|");
  const shape: EndpointShape = {
    path: splitNames(pathPart),
    query: splitNames(queryPart),
    body: bodyPart === "b:1",
  };
  shapeCache.set(operationId, shape);
  return shape;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new ValidationError("Invalid CRLF sequence in header value");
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
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Trello REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "key", token: "token" });
 * const me = await client.api("getMembersByIdMember", { path: { idMember: "me" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly api: Api;
  private readonly origin: string;
  private readonly apiKey: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly byOperationId: ReadonlyMap<string, EndpointSpec>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
    this.apiKey = options.apiKey;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.byOperationId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    this.api = (operationId, args, callOptions) => this.request(operationId, args, callOptions);
  }

  /** Look up the manifest entry of an operation. */
  endpoint(operationId: string): EndpointSpec {
    const entry = this.byOperationId.get(operationId);
    if (!entry) {
      throw new ValidationError(`Unknown operation: ${operationId}`);
    }
    return entry;
  }

  /** Build a same-origin URL for an operation, validating required parameters. */
  buildUrl(operationId: string, args: RequestArgs = {}): URL {
    const entry = this.endpoint(operationId);
    const shape = describeEndpoint(operationId);
    const pathValues = args.path ?? {};
    for (const name of Object.keys(pathValues)) {
      if (!shape.path.includes(name)) {
        throw new ValidationError(`Unknown path parameter "${name}" for ${operationId}`);
      }
    }
    const path = entry.path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathValues[name];
      if (value === undefined || value === null || value === "") {
        throw new ValidationError(`Missing path parameter "${name}" for ${operationId}`);
      }
      return encodeURIComponent(String(value));
    });

    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new ValidationError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new ValidationError("URL origin mismatch (SSRF blocked)");
    }

    for (const [name, value] of Object.entries(args.query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(name, String(value));
      }
    }
    for (const name of shape.query) {
      if (url.searchParams.has(name)) {
        continue;
      }
      const fallback = name === "key" ? this.apiKey : name === "token" ? this.token : undefined;
      if (fallback !== undefined) {
        url.searchParams.set(name, fallback);
      }
    }
    for (const name of shape.query) {
      if (!url.searchParams.has(name)) {
        throw new ValidationError(`Missing required query parameter "${name}" for ${operationId}`);
      }
    }
    return url;
  }

  /** Invoke one operation by id (alias of {@link OrchidClient.request}). */
  async call<T = unknown>(
    operationId: string,
    args: RequestArgs = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(operationId, args, options);
  }

  /** Invoke one operation with retries, timeouts and abort propagation. */
  async request<T = unknown>(
    operationId: string,
    args: RequestArgs = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const entry = this.endpoint(operationId);
    const url = this.buildUrl(operationId, args);
    const method = entry.method;
    const payload = args.body === undefined ? undefined : JSON.stringify(args.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${entry.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof ValidationError) {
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
    throw new Error(`Request failed: ${method} ${entry.path}`);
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
