/**
 * Zero-dependency TypeScript SDK for the Google Keep API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-keep-v1-openapi.json`.
 */
import type {
  BatchCreatePermissionsRequest,
  BatchCreatePermissionsResponse,
  BatchDeletePermissionsRequest,
  Empty,
  GetNoteParams,
  ListNotesParams,
  ListNotesResponse,
  Note,
  SystemQueryParams,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link KeepClient}. */
export interface KeepClientOptions {
  /** API root, defaults to `https://keep.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link KeepClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class KeepApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KeepApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://keep.googleapis.com";

function assertNoControlChars(value: string, label: string): void {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Refusing ${label} containing CR or LF`);
  }
}

/**
 * Encodes a resource-name style path parameter (`notes/{id}`) segment by
 * segment, rejecting traversal sequences and control characters.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  assertNoControlChars(raw, "path parameter");
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
      }
      if (segment.includes("\\")) {
        throw new Error("Unsafe path parameter: backslash is not allowed");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof KeepApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Flattens system/operation query parameters into primitive transport values. */
function toQuery(params?: object): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  if (!params) {
    return out;
  }
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Typed client for the Google Keep API v1. */
export class KeepClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: KeepClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof KeepApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertNoControlChars(value, "header value");
      headers.set(key, value);
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        assertNoControlChars(value, "header value");
        headers.set(key, value);
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      assertNoControlChars(bearer, "bearer token");
      headers.set("Authorization", `Bearer ${bearer}`);
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new KeepApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- notes --------------------------------------------------------------

  /** `GET /v1/notes` - Lists notes (`keep.notes.list`). */
  listNotes(params?: ListNotesParams): Promise<ListNotesResponse> {
    return this.request<ListNotesResponse>("GET", "/v1/notes", { query: toQuery(params) });
  }

  /** `POST /v1/notes` - Creates a new note (`keep.notes.create`). */
  createNote(body: Note, params?: SystemQueryParams): Promise<Note> {
    return this.request<Note>("POST", "/v1/notes", { body, query: toQuery(params) });
  }

  /** `GET /v1/{name}` - Gets a note (`keep.notes.get`). */
  getNote(name: string, params?: GetNoteParams): Promise<Note> {
    return this.request<Note>("GET", "/v1/{name}", { pathParams: { name }, query: toQuery(params) });
  }

  /** `DELETE /v1/{name}` - Deletes a note (`keep.notes.delete`). */
  deleteNote(name: string, params?: SystemQueryParams): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query: toQuery(params) });
  }

  // ---- permissions --------------------------------------------------------

  /** `POST /v1/{parent}/permissions:batchCreate` - Creates permissions (`keep.notes.permissions.batchCreate`). */
  batchCreatePermissions(
    parent: string,
    body: BatchCreatePermissionsRequest,
    params?: SystemQueryParams
  ): Promise<BatchCreatePermissionsResponse> {
    return this.request<BatchCreatePermissionsResponse>("POST", "/v1/{parent}/permissions:batchCreate", {
      pathParams: { parent },
      body,
      query: toQuery(params),
    });
  }

  /** `POST /v1/{parent}/permissions:batchDelete` - Deletes permissions (`keep.notes.permissions.batchDelete`). */
  batchDeletePermissions(
    parent: string,
    body: BatchDeletePermissionsRequest,
    params?: SystemQueryParams
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{parent}/permissions:batchDelete", {
      pathParams: { parent },
      body,
      query: toQuery(params),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/notes", operationId: "keep.notes.list" },
  { method: "POST", path: "/v1/notes", operationId: "keep.notes.create" },
  { method: "DELETE", path: "/v1/{name}", operationId: "keep.notes.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "keep.notes.get" },
  { method: "POST", path: "/v1/{parent}/permissions:batchCreate", operationId: "keep.notes.permissions.batchCreate" },
  { method: "POST", path: "/v1/{parent}/permissions:batchDelete", operationId: "keep.notes.permissions.batchDelete" },
];
