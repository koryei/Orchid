/**
 * Zero-dependency TypeScript SDK for the Google Web Risk API v1
 * (`apisguru-apis-googleapis.com-webrisk-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { expandPath } from "./expand";
import { commonQuery, toQuery } from "./query";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/hashes:search", operationId: "webrisk.hashes.search" },
  { method: "GET", path: "/v1/threatLists:computeDiff", operationId: "webrisk.threatLists.computeDiff" },
  { method: "GET", path: "/v1/uris:search", operationId: "webrisk.uris.search" },
  { method: "DELETE", path: "/v1/{name}", operationId: "webrisk.projects.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "webrisk.projects.operations.get" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "webrisk.projects.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "webrisk.projects.operations.cancel" },
  { method: "POST", path: "/v1/{parent}/submissions", operationId: "webrisk.projects.submissions.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Threat list identifiers used across the Web Risk API. */
export type ThreatType =
  | "THREAT_TYPE_UNSPECIFIED"
  | "MALWARE"
  | "SOCIAL_ENGINEERING"
  | "UNWANTED_SOFTWARE"
  | "SOCIAL_ENGINEERING_EXTENDED_COVERAGE";

/** Compression algorithms a diff client can decode. */
export type CompressionType = "COMPRESSION_TYPE_UNSPECIFIED" | "RAW" | "RICE";

/** Kind of payload carried by a threat list diff response. */
export type ResponseType = "RESPONSE_TYPE_UNSPECIFIED" | "DIFF" | "RESET";

/** Common Google API query parameters supported by every operation. */
export interface CommonParams {
  /** API key (`key`). */
  apiKey?: string;
  /** OAuth 2.0 access token (`access_token`). */
  accessToken?: string;
  /** Legacy OAuth 2.0 token (`oauth_token`). */
  oauthToken?: string;
  /** Partial response field selector (`fields`). */
  fields?: string;
  /** Quota bucket identifier (`quotaUser`). */
  quotaUser?: string;
  /** Pretty-print JSON responses (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Response format (`alt`). */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name (`callback`). */
  callback?: string;
  /** Legacy upload type (`uploadType`). */
  uploadType?: string;
  /** Upload protocol (`upload_protocol`). */
  uploadProtocol?: string;
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
}

/** Rice-Golomb encoded payload used for compressed hashes and indices. */
export interface RiceDeltaEncoding {
  encodedData?: string;
  entryCount?: number;
  firstValue?: string;
  riceParameter?: number;
}

/** Uncompressed threat entries in hash format. */
export interface RawHashes {
  prefixSize?: number;
  rawHashes?: string;
}

/** Raw indices to remove from a local list. */
export interface RawIndices {
  indices?: number[];
}

/** Entries to add to a local threat list database. */
export interface ThreatEntryAdditions {
  rawHashes?: RawHashes[];
  riceHashes?: RiceDeltaEncoding;
}

/** Entries to remove from a local threat list database. */
export interface ThreatEntryRemovals {
  rawIndices?: RawIndices;
  riceIndices?: RiceDeltaEncoding;
}

/** Expected client database state after applying a diff. */
export interface ComputeThreatListDiffResponseChecksum {
  sha256?: string;
}

/** Response of `GET /v1/threatLists:computeDiff`. */
export interface ComputeThreatListDiffResponse {
  additions?: ThreatEntryAdditions;
  checksum?: ComputeThreatListDiffResponseChecksum;
  newVersionToken?: string;
  recommendedNextDiff?: string;
  removals?: ThreatEntryRemovals;
  responseType?: ResponseType;
}

/** A matching full hash returned by the hash search. */
export interface SearchHashesResponseThreatHash {
  expireTime?: string;
  hash?: string;
  threatTypes?: ThreatType[];
}

/** Response of `GET /v1/hashes:search`. */
export interface SearchHashesResponse {
  negativeExpireTime?: string;
  threats?: SearchHashesResponseThreatHash[];
}

/** A matching URI threat entry. */
export interface SearchUrisResponseThreatUri {
  expireTime?: string;
  threatTypes?: ThreatType[];
}

/** Response of `GET /v1/uris:search`. */
export interface SearchUrisResponse {
  threat?: SearchUrisResponseThreatUri;
}

/** A URI suspected of hosting malicious content. */
export interface Submission {
  uri?: string;
}

/** gRPC-style status payload attached to failed operations. */
export interface RpcStatus {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** A long-running operation resource. */
export interface LongrunningOperation {
  done?: boolean;
  error?: RpcStatus;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  nextPageToken?: string;
  operations?: LongrunningOperation[];
}

/** Body of `POST /v1/{name}:cancel`. */
export type CancelOperationRequest = Record<string, never>;

/** Generic empty message response. */
export type Empty = Record<string, never>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

/** Parameters of `GET /v1/hashes:search`. */
export interface SearchHashesParams extends CommonParams {
  hashPrefix?: string;
  threatTypes?: readonly ThreatType[];
}

/** Parameters of `GET /v1/threatLists:computeDiff`. */
export interface ComputeDiffParams extends CommonParams {
  maxDatabaseEntries?: number;
  maxDiffEntries?: number;
  supportedCompressions?: readonly CompressionType[];
  threatType?: ThreatType;
  versionToken?: string;
}

/** Parameters of `GET /v1/uris:search`. */
export interface SearchUrisParams extends CommonParams {
  threatTypes?: readonly ThreatType[];
  uri?: string;
}

/** Parameters of `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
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

const DEFAULT_BASE_URL = "https://webrisk.googleapis.com";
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
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Google Web Risk API v1.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WEBRISK_KEY });
 * const result = await client.searchUris({ uri: "http://testsafebrowsing.appspot.com/" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{param}` placeholders, rejecting traversal and control characters. */
  expandPath(path: string, params: Record<string, string> = {}): string {
    return expandPath(path, params);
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /v1/hashes:search` — full hashes matching a hash prefix. */
  async searchHashes(params: SearchHashesParams = {}, options: RequestOptions = {}): Promise<SearchHashesResponse> {
    return this.request<SearchHashesResponse>(
      "GET",
      "/v1/hashes:search",
      toQuery({
        ...commonQuery(params, this.apiKey),
        hashPrefix: params.hashPrefix,
        threatTypes: params.threatTypes,
      }),
      undefined,
      options
    );
  }

  /** `GET /v1/threatLists:computeDiff` — the most recent threat list diffs. */
  async computeThreatListDiff(
    params: ComputeDiffParams = {},
    options: RequestOptions = {}
  ): Promise<ComputeThreatListDiffResponse> {
    return this.request<ComputeThreatListDiffResponse>(
      "GET",
      "/v1/threatLists:computeDiff",
      toQuery({
        ...commonQuery(params, this.apiKey),
        "constraints.maxDatabaseEntries": params.maxDatabaseEntries,
        "constraints.maxDiffEntries": params.maxDiffEntries,
        "constraints.supportedCompressions": params.supportedCompressions,
        threatType: params.threatType,
        versionToken: params.versionToken,
      }),
      undefined,
      options
    );
  }

  /** `GET /v1/uris:search` — check whether a URI is on a threat list. */
  async searchUris(params: SearchUrisParams = {}, options: RequestOptions = {}): Promise<SearchUrisResponse> {
    return this.request<SearchUrisResponse>(
      "GET",
      "/v1/uris:search",
      toQuery({
        ...commonQuery(params, this.apiKey),
        threatTypes: params.threatTypes,
        uri: params.uri,
      }),
      undefined,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      expandPath("/v1/{name}", { name }),
      commonQuery({}, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — latest state of a long-running operation. */
  async getOperation(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<LongrunningOperation> {
    return this.request<LongrunningOperation>(
      "GET",
      expandPath("/v1/{name}", { name }),
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations under a resource. */
  async listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      expandPath("/v1/{name}/operations", { name }),
      toQuery({
        ...commonQuery(params, this.apiKey),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      expandPath("/v1/{name}:cancel", { name }),
      commonQuery({}, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{parent}/submissions` — submit a URI suspected of phishing. */
  async createSubmission(
    parent: string,
    body: Submission,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Submission> {
    return this.request<Submission>(
      "POST",
      expandPath("/v1/{parent}/submissions", { parent }),
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !url.searchParams.has("access_token")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
