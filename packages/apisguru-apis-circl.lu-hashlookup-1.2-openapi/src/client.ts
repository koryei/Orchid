/**
 * Zero-dependency TypeScript SDK for the CIRCL hashlookup API
 * (`apisguru-apis-circl.lu-hashlookup-1.2-openapi`).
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
  { method: "POST", path: "/bulk/md5", operationId: "post_bulkmd5" },
  { method: "POST", path: "/bulk/sha1", operationId: "post_bulksha1" },
  { method: "GET", path: "/children/{sha1}/{count}/{cursor}", operationId: "get_children" },
  { method: "GET", path: "/info", operationId: "get_info" },
  { method: "GET", path: "/lookup/md5/{md5}", operationId: "get_lookup_md5" },
  { method: "GET", path: "/lookup/sha1/{sha1}", operationId: "get_lookup_sha1" },
  { method: "GET", path: "/lookup/sha256/{sha256}", operationId: "get_lookup_sha256" },
  { method: "GET", path: "/parents/{sha1}/{count}/{cursor}", operationId: "get_parents" },
  { method: "GET", path: "/session/create/{name}", operationId: "get_session_create" },
  { method: "GET", path: "/session/get/{name}", operationId: "get_session_matches" },
  { method: "GET", path: "/stats/top", operationId: "get_stattop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Hash algorithm understood by the bulk and lookup endpoints. */
export type HashAlgorithm = "md5" | "sha1" | "sha256";

/** Body of the bulk search endpoints: a JSON array of hashes in the key `hashes`. */
export interface BulkRequest {
  readonly hashes: readonly string[];
}

/** Result of a bulk search: one entry per hash, with the known file metadata. */
export interface BulkResponse {
  readonly [hash: string]: unknown;
}

/** Metadata about the hashlookup database returned by `GET /info`. */
export interface HashlookupInfo {
  readonly [key: string]: unknown;
}

/** One known file entry returned by the lookup endpoints. */
export interface HashlookupEntry {
  readonly [key: string]: unknown;
}

/** Children or parents listing of a SHA-1 digest. */
export interface RelatedHashes {
  readonly [key: string]: unknown;
}

/** A session key attached to a name, used to keep search context. */
export interface Session {
  readonly [key: string]: unknown;
}

/** Top most queried values. */
export interface StatsTop {
  readonly [key: string]: unknown;
}

/** Constructor options for {@link HashlookupClient}. */
export interface ClientOptions {
  /** API root, defaults to the public hashlookup server. */
  baseUrl?: string;
  /** Session name sent as the `hashlookup_session` header. */
  session?: string;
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

const DEFAULT_BASE_URL = "https://hashlookup.circl.lu";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HEX_PATTERN = /^[0-9a-fA-F]+$/;
const HASH_LENGTHS: Readonly<Record<HashAlgorithm, number>> = {
  md5: 32,
  sha1: 40,
  sha256: 64,
};
const SESSION_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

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

/** Validate and normalize a hash for the given algorithm. */
export function normalizeHash(hash: string, algorithm: HashAlgorithm): string {
  const value = hash.trim().toLowerCase();
  const expected = HASH_LENGTHS[algorithm];
  if (value.length !== expected || !HEX_PATTERN.test(value)) {
    throw new Error(`${algorithm.toUpperCase()} value incorrect, expecting a ${algorithm.toUpperCase()} value in hex format`);
  }
  return value;
}

function sanitizeSessionName(name: string): string {
  if (!SESSION_NAME_PATTERN.test(name)) {
    throw new Error("Invalid session name");
  }
  return name;
}

function sanitizeCount(count: number): number {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error("count must be a non-negative integer");
  }
  return count;
}

function sanitizeCursor(cursor: string | number): string {
  const raw = String(cursor);
  if (!/^\d+$/.test(raw)) {
    throw new Error("cursor must be a numeric offset");
  }
  return raw;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !allowText) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the CIRCL hashlookup API.
 *
 * @example
 * const client = new HashlookupClient();
 * const entry = await client.lookupSha1("8e7c4d...");
 */
export class HashlookupClient {
  readonly baseUrl: string;
  private readonly session: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.session = options.session;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /bulk/md5` — bulk search of MD5 hashes. */
  async bulkMd5(body: BulkRequest, options: RequestOptions = {}): Promise<BulkResponse> {
    return this.bulk("md5", body, options);
  }

  /** `POST /bulk/sha1` — bulk search of SHA-1 hashes. */
  async bulkSha1(body: BulkRequest, options: RequestOptions = {}): Promise<BulkResponse> {
    return this.bulk("sha1", body, options);
  }

  /** `GET /children/{sha1}/{count}/{cursor}` — children of a SHA-1 digest. */
  async children(
    sha1: string,
    count: number,
    cursor: string | number,
    options: RequestOptions = {}
  ): Promise<RelatedHashes> {
    return this.request<RelatedHashes>(
      "GET",
      "/children/{sha1}/{count}/{cursor}",
      { sha1: normalizeHash(sha1, "sha1"), count: sanitizeCount(count), cursor: sanitizeCursor(cursor) },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /info` — info about the hashlookup database. */
  async info(options: RequestOptions = {}): Promise<HashlookupInfo> {
    return this.request<HashlookupInfo>("GET", "/info", {}, undefined, undefined, false, options);
  }

  /** `GET /lookup/md5/{md5}` — lookup an MD5 digest. */
  async lookupMd5(md5: string, options: RequestOptions = {}): Promise<HashlookupEntry> {
    return this.request<HashlookupEntry>(
      "GET",
      "/lookup/md5/{md5}",
      { md5: normalizeHash(md5, "md5") },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /lookup/sha1/{sha1}` — lookup a SHA-1 digest. */
  async lookupSha1(sha1: string, options: RequestOptions = {}): Promise<HashlookupEntry> {
    return this.request<HashlookupEntry>(
      "GET",
      "/lookup/sha1/{sha1}",
      { sha1: normalizeHash(sha1, "sha1") },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /lookup/sha256/{sha256}` — lookup a SHA-256 digest. */
  async lookupSha256(sha256: string, options: RequestOptions = {}): Promise<HashlookupEntry> {
    return this.request<HashlookupEntry>(
      "GET",
      "/lookup/sha256/{sha256}",
      { sha256: normalizeHash(sha256, "sha256") },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /parents/{sha1}/{count}/{cursor}` — parents of a SHA-1 digest. */
  async parents(
    sha1: string,
    count: number,
    cursor: string | number,
    options: RequestOptions = {}
  ): Promise<RelatedHashes> {
    return this.request<RelatedHashes>(
      "GET",
      "/parents/{sha1}/{count}/{cursor}",
      { sha1: normalizeHash(sha1, "sha1"), count: sanitizeCount(count), cursor: sanitizeCursor(cursor) },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /session/create/{name}` — create a session key attached to a name. */
  async sessionCreate(name: string, options: RequestOptions = {}): Promise<Session> {
    return this.request<Session>(
      "GET",
      "/session/create/{name}",
      { name: sanitizeSessionName(name) },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /session/get/{name}` — matching and non-matching hashes of a session. */
  async sessionMatches(name: string, options: RequestOptions = {}): Promise<Session> {
    return this.request<Session>(
      "GET",
      "/session/get/{name}",
      { name: sanitizeSessionName(name) },
      undefined,
      undefined,
      false,
      options
    );
  }

  /** `GET /stats/top` — top 100 of the most queried values. */
  async statsTop(options: RequestOptions = {}): Promise<StatsTop> {
    return this.request<StatsTop>("GET", "/stats/top", {}, undefined, undefined, false, options);
  }

  private async bulk(
    algorithm: HashAlgorithm,
    body: BulkRequest,
    options: RequestOptions
  ): Promise<BulkResponse> {
    if (!Array.isArray(body.hashes) || body.hashes.length === 0) {
      throw new Error("A bulk search needs at least one hash");
    }
    const hashes = body.hashes.map((hash) => normalizeHash(hash, algorithm));
    return this.request<BulkResponse>(
      "POST",
      `/bulk/${algorithm}`,
      {},
      undefined,
      { hashes },
      false,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    allowText: boolean,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.session !== undefined) {
          headers.set("hashlookup_session", sanitizeHeaderValue(this.session));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, allowText);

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

/** Convenience factory mirroring `new HashlookupClient(options)`. */
export function createClient(options: ClientOptions = {}): HashlookupClient {
  return new HashlookupClient(options);
}
