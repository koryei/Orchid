/**
 * Zero-dependency TypeScript SDK for the Monarch Initiative BioLink API
 * (`apisguru-apis-monarchinitiative.org-1.1.14-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { OPERATIONS, type OperationId, type OperationSpec } from "./operations";

export { OPERATIONS, PATH_PARAM_NAMES, type OperationId, type OperationSpec } from "./operations";

/** One OpenAPI operation exposed by the SDK. */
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Query-parameter bag; unknown keys are ignored by typed helpers. */
export type QueryParams = Record<string, QueryValue>;

/** Path-parameter bag, e.g. `{ id: "NCBIGene:84570" }`. */
export type PathParams = Record<string, PathValue>;

/** Per-call options. */
export interface RequestOptions {
  /** Path parameters interpolated into the operation path. */
  path?: PathParams;
  /** Query-string parameters. */
  query?: QueryParams;
  /** JSON request body (only sent for operations that accept one). */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
}

/** Constructor options for {@link BioLinkClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL plus host. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://api.monarchinitiative.org/api";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

function findOperation(operationId: string): OperationSpec {
  const op = OPERATIONS.find((entry) => entry.operationId === operationId);
  if (!op) throw new Error(`Unknown operationId: ${operationId}`);
  return op;
}

/**
 * Typed client for the Monarch Initiative BioLink API.
 *
 * @example
 * const client = new BioLinkClient();
 * const term = await client.call("get_ontology_term", { path: { id: "HP:0000118" } });
 */
export class BioLinkClient {
  readonly baseUrl: string;
  readonly operations: readonly OperationSpec[] = OPERATIONS;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known operation path. */
  buildUrl(path: string, pathParams: PathParams = {}, query?: QueryParams): URL {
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
    appendQuery(url, query);
    return url;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: OperationId, options: RequestOptions = {}): Promise<T> {
    const op = findOperation(operationId);
    return this.request<T>(op.method, op.path, options);
  }

  /** Low-level escape hatch: invoke any documented path directly. */
  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.path, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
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

    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /association/between/{subject}/{object}` */
  associationBetween(path: PathParams, query?: QueryParams): Promise<unknown> {
    return this.call("get_associations_between", { path, query });
  }

  /** `GET /association/from/{subject}` */
  associationsFrom(path: PathParams, query?: QueryParams): Promise<unknown> {
    return this.call("get_associations_from", { path, query });
  }

  /** `GET /association/to/{object}` */
  associationsTo(path: PathParams, query?: QueryParams): Promise<unknown> {
    return this.call("get_associations_to", { path, query });
  }

  /** `GET /bioentity/{id}` */
  object(id: string, query?: QueryParams): Promise<unknown> {
    return this.call("get_generic_object", { path: { id }, query });
  }

  /** `GET /bioentity/{type}/{id}` */
  objectByType(type: string, id: string, query?: QueryParams): Promise<unknown> {
    return this.call("get_generic_object_by_type", { path: { type, id }, query });
  }

  /** `GET /bioentity/{id}/associations` */
  associations(id: string, query?: QueryParams): Promise<unknown> {
    return this.call("get_generic_associations", { path: { id }, query });
  }

  /** `GET /ontology/term/{id}` */
  ontologyTerm(id: string): Promise<unknown> {
    return this.call("get_ontology_term", { path: { id } });
  }

  /** `GET /ontology/term/{id}/subsets` */
  ontologyTermSubsets(id: string): Promise<unknown> {
    return this.call("get_ontology_term_subsets", { path: { id } });
  }

  /** `GET /search/entity/{term}` */
  search(term: string, query?: QueryParams): Promise<unknown> {
    return this.call("get_search_entities", { path: { term }, query });
  }

  /** `GET /search/entity/autocomplete/{term}` */
  autocomplete(term: string, query?: QueryParams): Promise<unknown> {
    return this.call("get_autocomplete", { path: { term }, query });
  }

  /** `GET /metadata/datasets` */
  datasets(): Promise<unknown> {
    return this.call("get_metadata_for_datasets");
  }

  /** `GET /variation/set/` */
  variantSets(query?: QueryParams): Promise<unknown> {
    return this.call("get_variant_sets_collection", { query });
  }

  /** `GET /variation/set/{id}` */
  variantSet(id: string): Promise<unknown> {
    return this.call("get_variant_set_item", { path: { id } });
  }

  /** `PUT /variation/set/{id}` */
  saveVariantSet(id: string, body: unknown): Promise<unknown> {
    return this.call("put_variant_set_item", { path: { id }, body });
  }

  /** `DELETE /variation/set/{id}` */
  deleteVariantSet(id: string): Promise<unknown> {
    return this.call("delete_variant_set_item", { path: { id } });
  }

  /** `POST /sim/compare` */
  compareSimilarity(body: unknown): Promise<unknown> {
    return this.call("post_sim_compare", { body });
  }
}

/** Convenience factory mirroring `new BioLinkClient(options)`. */
export function createClient(options: ClientOptions = {}): BioLinkClient {
  return new BioLinkClient(options);
}
