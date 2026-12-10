/**
 * Zero-dependency TypeScript SDK for the BC Laws API
 * (`apisguru-apis-bclaws.ca-bclaws-1.0.0-openapi`).
 *
 * Every operation defined by the OpenAPI document is exposed here using only
 * Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/content/{aspectId}", operationId: "listAspectContent" },
  { method: "GET", path: "/content/{aspectId}/{civixDocumentId}", operationId: "getAspectDocument" },
  {
    method: "GET",
    path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}",
    operationId: "getDocumentHtml",
  },
  {
    method: "GET",
    path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}",
    operationId: "searchDocumentHtml",
  },
  {
    method: "GET",
    path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml",
    operationId: "getDocumentXml",
  },
  {
    method: "GET",
    path: "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}",
    operationId: "searchDocumentXml",
  },
  { method: "GET", path: "/search/{aspectId}/fullsearch", operationId: "fullSearch" },
];

/** The `aspect` (content group) identifiers accepted by the API. */
export const ASPECT_IDS = [
  "complete",
  "corpreg",
  "bcgaz1",
  "bcgaz2",
  "oic",
  "psl",
  "ecb",
  "hscr",
  "arch_oic",
] as const;

/** Identifier of an `aspect` (content group) of the BC Laws library. */
export type AspectId = (typeof ASPECT_IDS)[number];

/** JSON primitive returned by the metadata endpoints. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON object returned by the metadata endpoints. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Any JSON array returned by the metadata endpoints. */
export type JsonArray = readonly JsonValue[];

/** Any JSON value returned by the metadata endpoints. */
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;

/** Parameters accepted by the document endpoints. */
export interface DocumentParams {
  /** The identifier of the `aspect` (content group) to search. */
  aspectId: AspectId;
  /** Index identification code, e.g. `statreg`. */
  civixIndexId: string;
  /** The document identification code for an index or directory, e.g. `01009_01`. */
  civixDocumentId: string;
}

/** Parameters accepted by the highlighted document search endpoints. */
export interface DocumentSearchParams extends DocumentParams {
  /** The text to search for within the document. */
  searchString: string;
}

/** Parameters accepted by the full text search endpoint. */
export interface FullSearchParams {
  /** query term */
  q: string;
  /** first hit (start index) */
  s: string;
  /** last hit (end index) */
  e: number;
  /** number of fragment snippets to return (< 10) */
  nFrag: number;
  /** length of fragment snippets (< 200) */
  lFrag: number;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link BcLawsClient}. */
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

const DEFAULT_BASE_URL = "https://www.bclaws.ca/civix";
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

/** Fill `{name}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** True when `value` is one of the documented aspect identifiers. */
export function isAspectId(value: string): value is AspectId {
  return (ASPECT_IDS as readonly string[]).includes(value);
}

function parseJsonBody(text: string, ok: boolean): unknown {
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
 * Typed client for the BC Laws API.
 *
 * @example
 * const client = new BcLawsClient();
 * const listing = await client.listAspectContent("complete");
 */
export class BcLawsClient {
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

  /**
   * `GET /content/{aspectId}` — documents and directories inside an aspect.
   */
  async listAspectContent(
    aspectId: AspectId,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = fillPath("/content/{aspectId}", { aspectId });
    return this.request<JsonValue>("GET", path, {}, "json", options);
  }

  /**
   * `GET /content/{aspectId}/{civixDocumentId}` — metadata for an index or
   * directory of an aspect.
   */
  async getAspectDocument(
    aspectId: AspectId,
    civixDocumentId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = fillPath("/content/{aspectId}/{civixDocumentId}", { aspectId, civixDocumentId });
    return this.request<JsonValue>("GET", path, {}, "json", options);
  }

  /**
   * `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}` — a document
   * of the legislative repository in HTML format.
   */
  async getDocumentHtml(params: DocumentParams, options: RequestOptions = {}): Promise<string> {
    const path = fillPath("/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}", {
      aspectId: params.aspectId,
      civixIndexId: params.civixIndexId,
      civixDocumentId: params.civixDocumentId,
    });
    return this.request<string>("GET", path, {}, "text", options);
  }

  /**
   * `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}`
   * — a document in HTML format with the search text highlighted.
   */
  async searchDocumentHtml(
    params: DocumentSearchParams,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = fillPath(
      "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}",
      {
        aspectId: params.aspectId,
        civixIndexId: params.civixIndexId,
        civixDocumentId: params.civixDocumentId,
        searchString: params.searchString,
      }
    );
    return this.request<string>("GET", path, {}, "text", options);
  }

  /**
   * `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml` — a
   * document of the legislative repository in XML format.
   */
  async getDocumentXml(params: DocumentParams, options: RequestOptions = {}): Promise<string> {
    const path = fillPath("/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml", {
      aspectId: params.aspectId,
      civixIndexId: params.civixIndexId,
      civixDocumentId: params.civixDocumentId,
    });
    return this.request<string>("GET", path, {}, "text", options);
  }

  /**
   * `GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}`
   * — a document in XML format with the search text highlighted.
   */
  async searchDocumentXml(
    params: DocumentSearchParams,
    options: RequestOptions = {}
  ): Promise<string> {
    const path = fillPath(
      "/document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}",
      {
        aspectId: params.aspectId,
        civixIndexId: params.civixIndexId,
        civixDocumentId: params.civixDocumentId,
        searchString: params.searchString,
      }
    );
    return this.request<string>("GET", path, {}, "text", options);
  }

  /**
   * `GET /search/{aspectId}/fullsearch` — metadata available for a search term
   * within an aspect.
   */
  async fullSearch(
    aspectId: AspectId,
    params: FullSearchParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    const path = fillPath("/search/{aspectId}/fullsearch", { aspectId });
    return this.request<JsonValue>(
      "GET",
      path,
      { q: params.q, s: params.s, e: params.e, nFrag: params.nFrag, lFrag: params.lFrag },
      "json",
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    mode: "json" | "text",
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", mode === "json" ? "application/json" : "*/*");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return (mode === "text" ? text : parseJsonBody(text, true)) as T;
        }
        const body = parseJsonBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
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

/** Convenience factory mirroring `new BcLawsClient(options)`. */
export function createClient(options: ClientOptions = {}): BcLawsClient {
  return new BcLawsClient(options);
}
