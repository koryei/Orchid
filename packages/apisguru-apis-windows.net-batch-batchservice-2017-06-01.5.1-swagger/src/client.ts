/**
 * Zero-dependency TypeScript SDK for the Azure Batch Service REST API
 * (`2017-06-01.5.1`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every `(METHOD, path)` pair of the OpenAPI document is exposed through
 * {@link SDK_ENDPOINTS} and the typed {@link BatchClient.ops} record.
 */
import { OPERATIONS, type Operation } from "./operations";

/** One endpoint exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Identifier of a generated operation, e.g. `Job_List`. */
export type OperationId = (typeof OPERATIONS)[number]["operationId"];

/** Method signature of every generated operation. */
export type OperationFn = (request?: OperationRequest) => Promise<unknown>;

/** Typed record of every operation keyed by `operationId`. */
export type Operations = { readonly [K in OperationId]: OperationFn };

/** Value accepted as a query-string parameter. */
export type ParamValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call input shared by every generated operation method. */
export interface OperationRequest {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, ParamValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Configuration for {@link BatchClient}. */
export interface BatchClientOptions {
  /** Service root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent as the required `api-version` query parameter. */
  apiVersion?: string;
  /** Headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Error thrown for non-2xx responses. */
export class BatchApiError extends Error {
  readonly status: number;
  readonly operationId: string;
  readonly body: unknown;

  constructor(message: string, status: number, operationId: string, body: unknown) {
    super(message);
    this.name = "BatchApiError";
    this.status = status;
    this.operationId = operationId;
    this.body = body;
  }
}

/** Default service root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://batch.core.windows.net";
/** Default API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2017-06-01.5.1";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OPERATION_BY_ID: ReadonlyMap<string, Operation> = new Map(
  OPERATIONS.map((op) => [op.operationId, op])
);

/** Looks up an operation descriptor, throwing for unknown identifiers. */
export function getOperation(operationId: string): Operation {
  const op = OPERATION_BY_ID.get(operationId);
  if (op === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return op;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encodes one path parameter while preserving `/` separators.
 *
 * Traversal segments and control characters are rejected so hostile input can
 * never escape the configured endpoint path.
 */
function encodeSegment(value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Unsafe path parameter: control character");
  }
  return value
    .split("/")
    .map((part) => {
      if (part === ".." || part === "." || part.split("\\").includes("..")) {
        throw new Error(`Unsafe path parameter: ${value}`);
      }
      return encodeURIComponent(part);
    })
    .join("/");
}

function parsePayload(text: string): unknown {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Azure Batch Service API.
 *
 * @example
 * const client = new BatchClient({ baseUrl: "https://account.region.batch.azure.com" });
 * const pools = await client.ops.Pool_List({ query: { $select: "id,state" } });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly ops: Operations;
  private readonly defaultHeaders: Readonly<Record<string, string>>;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(options: BatchClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultHeaders = { Accept: "application/json", ...options.headers };
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.ops = Object.fromEntries(
      OPERATIONS.map((op) => [op.operationId, (request?: OperationRequest) => this.call(op.operationId, request)])
    ) as Operations;
  }

  /** Resolves an operation path and query against the configured base URL. */
  buildUrl(operationId: OperationId, request: OperationRequest = {}): URL {
    const op = getOperation(operationId);
    const resolved = op.path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = request.pathParams?.[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(request.query ?? {})) {
      if (value === undefined || value === null) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /** Executes one operation, retrying transient failures. */
  async call<T = unknown>(operationId: OperationId, request: OperationRequest = {}): Promise<T> {
    const op = getOperation(operationId);
    const url = this.buildUrl(operationId, request);
    const payload = request.body === undefined ? undefined : JSON.stringify(request.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      request.signal?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(request.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json; odata=minimalmetadata");
        }
        const init: RequestInit = { method: op.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url.toString(), init);
        const parsed = parsePayload(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new BatchApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          operationId,
          parsed
        );
      } catch (error) {
        if (error instanceof BatchApiError) {
          throw error;
        }
        lastError = error;
        if (request.signal?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        request.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${operationId}`);
  }
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: BatchClientOptions = {}): BatchClient {
  return new BatchClient(options);
}
