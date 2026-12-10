/**
 * Zero-dependency TypeScript SDK for PayRun.IO (`23.24.2.136`).
 *
 * Transport uses pure Web Standards only: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */
import { OPERATIONS, type OperationRow } from "./endpoints";

export { OPERATIONS, type OperationRow };
export type { SdkEndpoint } from "./endpoints";

/** Arbitrary JSON payload shape for OpenAPI bodies that are not fully modelled. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Default API origin taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://api.test.payrun.io";

/** Query parameter values accepted by the SDK. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Signal that aborts the underlying request. */
  signal?: AbortSignal;
  /** Query string parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
}

/** Configuration for {@link PayRunClient}. */
export interface PayRunClientConfig {
  baseUrl?: string;
  /** OAuth 1 `Authorization` header value. */
  authorization?: string;
  /** Target API version sent as the `Api-Version` header. */
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Error thrown for non-successful HTTP responses and transport failures. */
export class PayRunError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PayRunError";
    this.status = status;
    this.body = body;
  }
}

/** One operation paired with the path parameters it requires. */
export interface OperationDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

const METHOD_ORDER = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function pathParamsOf(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function sortOperations(rows: readonly OperationRow[]): OperationRow[] {
  return [...rows].sort((a, b) => {
    if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
    return METHOD_ORDER.indexOf(a[0]) - METHOD_ORDER.indexOf(b[0]);
  });
}

/** Every operation with its path and query parameters resolved. */
export const OPERATION_DESCRIPTORS: readonly OperationDescriptor[] = sortOperations(OPERATIONS).map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
  pathParams: pathParamsOf(row[1]),
  queryParams: row[3] === "" ? [] : row[3].split(","),
  hasBody: row[4] === 1,
}));

/** Operation descriptor indexed by operation id. */
export const OPERATION_BY_ID: ReadonlyMap<string, OperationDescriptor> = new Map(
  OPERATION_DESCRIPTORS.map((op) => [op.operationId, op])
);

/** 100% of the operations declared by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly { method: string; path: string; operationId: string }[] =
  OPERATION_DESCRIPTORS.map((op) => ({ method: op.method, path: op.path, operationId: op.operationId }));

/** A single HTTP call described by an operation. */
export interface OperationRequest {
  operationId: string;
  /** Values for the `{Placeholder}` segments of the operation path. */
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Raw HTTP result returned by {@link PayRunClient.execute}. */
export interface OperationResponse<T = unknown> {
  status: number;
  headers: Headers;
  data: T;
}

const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PayRunError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryDelay(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

/**
 * Fill `{Placeholder}` segments of an operation path.
 * Values are URL-encoded and rejected when they could escape the segment.
 */
export function fillPath(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const raw = params[name];
    if (raw === undefined) {
      throw new PayRunError(`Missing path parameter: ${name}`, 0, undefined);
    }
    const value = String(raw);
    if (value.length === 0 || /[\\/]|\.\.|\0/.test(value)) {
      throw new PayRunError(`Unsafe path parameter: ${name}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Client for the PayRun.IO API.
 *
 * Every OpenAPI operation is reachable through {@link PayRunClient.request}
 * by its `operationId`, plus the generic {@link PayRunClient.execute} escape
 * hatch for fully explicit calls.
 */
export class PayRunClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: PayRunClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.authorization = config.authorization;
    this.apiVersion = config.apiVersion ?? "default";
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Operations exposed by this client. */
  get endpoints(): readonly { method: string; path: string; operationId: string }[] {
    return SDK_ENDPOINTS;
  }

  /** Look up an operation descriptor by operation id. */
  operation(operationId: string): OperationDescriptor {
    const op = OPERATION_BY_ID.get(operationId);
    if (!op) {
      throw new PayRunError(`Unknown operation: ${operationId}`, 0, undefined);
    }
    return op;
  }

  /** Invoke an operation by its `operationId`. */
  async request<T = unknown>(operationId: string, request: Omit<OperationRequest, "operationId"> = {}): Promise<T> {
    const response = await this.execute<T>({ ...request, operationId });
    return response.data;
  }

  /** Invoke an operation by id and keep the full HTTP response. */
  async execute<T = unknown>(request: OperationRequest): Promise<OperationResponse<T>> {
    const op = this.operation(request.operationId);
    const url = this.buildUrl(op.path, request.pathParams, request.query);
    const payload =
      request.body === undefined ? undefined : typeof request.body === "string" ? request.body : JSON.stringify(request.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = this.buildHeaders(request.headers);
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      const controller = request.signal ? undefined : new AbortController();
      const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      const signal = request.signal ?? controller?.signal;

      try {
        const response = await this.fetchImpl(url, {
          method: op.method,
          headers,
          body: payload,
          signal,
        });
        if (timer !== undefined) clearTimeout(timer);
        const text = await response.text();
        let data: unknown;
        if (text.length > 0) {
          try {
            data = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new PayRunError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            data = text;
          }
        }
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: data as T };
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), this.baseDelayMs * (attempt + 1)));
          continue;
        }
        throw new PayRunError(`HTTP ${response.status} for ${op.method} ${op.path}`, response.status, data);
      } catch (error) {
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof PayRunError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  }

  /** Build the absolute URL for an operation path. */
  buildUrl(template: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new PayRunError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const path = fillPath(template, pathParams);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new PayRunError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  private buildHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    headers.set("Api-Version", sanitizeHeader("Api-Version", this.apiVersion));
    if (this.authorization !== undefined) {
      headers.set("Authorization", sanitizeHeader("Authorization", this.authorization));
    }
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeader(name, value));
    }
    for (const [name, value] of Object.entries(extra ?? {})) {
      headers.set(name, sanitizeHeader(name, value));
    }
    return headers;
  }
}

/** Convenience factory mirroring `new PayRunClient(config)`. */
export function createClient(config: PayRunClientConfig = {}): PayRunClient {
  return new PayRunClient(config);
}
