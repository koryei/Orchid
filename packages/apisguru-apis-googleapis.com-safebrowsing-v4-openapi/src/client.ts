/**
 * Zero-dependency TypeScript SDK for the Google Safe Browsing API v4
 * (`apisguru-apis-googleapis.com-safebrowsing-v4-openapi`).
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
  { method: "GET", path: "/v4/encodedFullHashes/{encodedRequest}", operationId: "safebrowsing.encodedFullHashes.get" },
  { method: "GET", path: "/v4/encodedUpdates/{encodedRequest}", operationId: "safebrowsing.encodedUpdates.get" },
  { method: "POST", path: "/v4/fullHashes:find", operationId: "safebrowsing.fullHashes.find" },
  { method: "POST", path: "/v4/threatHits", operationId: "safebrowsing.threatHits.create" },
  { method: "POST", path: "/v4/threatListUpdates:fetch", operationId: "safebrowsing.threatListUpdates.fetch" },
  { method: "GET", path: "/v4/threatLists", operationId: "safebrowsing.threatLists.list" },
  { method: "POST", path: "/v4/threatMatches:find", operationId: "safebrowsing.threatMatches.find" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON request payload accepted by the write operations. */
export type JsonBody = Record<string, unknown>;

/** google.protobuf.Empty equivalent. */
export interface EmptyResponse {
  readonly [field: string]: unknown;
}

/** The expected state of a client's local database. */
export interface Checksum {
  sha256?: string;
}

/** Client metadata associated with Safe Browsing API requests. */
export interface ClientInfo {
  clientId?: string;
  clientVersion?: string;
}

/** An individual threat, e.g. a malicious URL or its hash representation. */
export interface ThreatEntry {
  digest?: string;
  hash?: string;
  url?: string;
}

/** A single metadata entry attached to a threat. */
export interface ThreatEntryMetadataEntry {
  key?: string;
  value?: string;
}

/** Metadata associated with a specific threat entry. */
export interface ThreatEntryMetadata {
  entries?: ThreatEntryMetadataEntry[];
}

/** A match when checking a threat entry against the Safe Browsing lists. */
export interface ThreatMatch {
  cacheDuration?: string;
  platformType?: string;
  threat?: ThreatEntry;
  threatEntryMetadata?: ThreatEntryMetadata;
  threatEntryType?: string;
  threatType?: string;
}

/** The information regarding one or more threats submitted for checking. */
export interface ThreatInfo {
  platformTypes?: string[];
  threatEntries?: ThreatEntry[];
  threatEntryTypes?: string[];
  threatTypes?: string[];
}

/** Response of the find-full-hashes operation. */
export interface FindFullHashesResponse {
  matches?: ThreatMatch[];
  minimumWaitDuration?: string;
  negativeCacheDuration?: string;
}

/** Response of the find-threat-matches operation. */
export interface FindThreatMatchesResponse {
  matches?: ThreatMatch[];
}

/** Describes an individual threat list. */
export interface ThreatListDescriptor {
  platformType?: string;
  threatEntryType?: string;
  threatType?: string;
}

/** Response of the list-threat-lists operation. */
export interface ListThreatListsResponse {
  threatLists?: ThreatListDescriptor[];
}

/** The Rice-Golomb encoded data used for compressed hashes or indices. */
export interface RiceDeltaEncoding {
  encodedData?: string;
  firstValue?: string;
  numEntries?: number;
  riceParameter?: number;
}

/** Uncompressed threat entries in hash format. */
export interface RawHashes {
  prefixSize?: number;
  rawHashes?: string;
}

/** A set of raw indices to remove from a local list. */
export interface RawIndices {
  indices?: number[];
}

/** A set of threats added to or removed from a client's local database. */
export interface ThreatEntrySet {
  compressionType?: string;
  rawHashes?: RawHashes;
  rawIndices?: RawIndices;
  riceHashes?: RiceDeltaEncoding;
  riceIndices?: RiceDeltaEncoding;
}

/** An update to an individual list. */
export interface ListUpdateResponse {
  additions?: ThreatEntrySet[];
  checksum?: Checksum;
  newClientState?: string;
  platformType?: string;
  removals?: ThreatEntrySet[];
  responseType?: string;
  threatEntryType?: string;
  threatType?: string;
}

/** Response of the fetch-threat-list-updates operation. */
export interface FetchThreatListUpdatesResponse {
  listUpdateResponses?: ListUpdateResponse[];
  minimumWaitDuration?: string;
}

/** A single resource related to a threat hit. */
export interface ThreatHitThreatSource {
  referrer?: string;
  remoteIp?: string;
  type?: string;
  url?: string;
}

/** Details about the user that encountered a threat. */
export interface ThreatHitUserInfo {
  regionCode?: string;
  userId?: string;
}

/** A threat hit reported by a client. */
export interface ThreatHit {
  clientInfo?: ClientInfo;
  entry?: ThreatEntry;
  platformType?: string;
  resources?: ThreatHitThreatSource[];
  threatType?: string;
  userInfo?: ThreatHitUserInfo;
}

/** Common Google API query parameters accepted by every operation. */
export interface CommonParams {
  /** V1 error format ("1" or "2"). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response ("json", "media" or "proto"). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket identifier. */
  quotaUser?: string;
  /** Upload protocol for media ("raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media ("media", "multipart"). */
  uploadType?: string;
}

/** Parameters for the encoded request operations. */
export interface EncodedRequestParams extends CommonParams {
  /** A serialized protobuf request, base64url encoded. */
  encodedRequest: string;
  /** A client ID uniquely identifying the client implementation. */
  clientId?: string;
  /** The version of the client implementation. */
  clientVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://safebrowsing.googleapis.com";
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Safe Browsing API v4.
 *
 * @example
 * const client = new OrchidClient({ key: "api-key" });
 * const lists = await client.listThreatLists();
 */
export class OrchidClient {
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v4/encodedFullHashes/{encodedRequest}` — full hashes for an encoded request. */
  async encodedFullHashes(
    params: EncodedRequestParams,
    options: RequestOptions = {}
  ): Promise<FindFullHashesResponse> {
    return this.request<FindFullHashesResponse>(
      "GET",
      `/v4/encodedFullHashes/${encodeURIComponent(params.encodedRequest)}`,
      {
        ...commonQuery(params),
        clientId: params.clientId,
        clientVersion: params.clientVersion,
      },
      undefined,
      options
    );
  }

  /** `GET /v4/encodedUpdates/{encodedRequest}` — threat list updates for an encoded request. */
  async encodedUpdates(
    params: EncodedRequestParams,
    options: RequestOptions = {}
  ): Promise<FetchThreatListUpdatesResponse> {
    return this.request<FetchThreatListUpdatesResponse>(
      "GET",
      `/v4/encodedUpdates/${encodeURIComponent(params.encodedRequest)}`,
      {
        ...commonQuery(params),
        clientId: params.clientId,
        clientVersion: params.clientVersion,
      },
      undefined,
      options
    );
  }

  /** `POST /v4/fullHashes:find` — finds the full hashes matching hash prefixes. */
  async findFullHashes(
    body: JsonBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<FindFullHashesResponse> {
    return this.request<FindFullHashesResponse>(
      "POST",
      "/v4/fullHashes:find",
      commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v4/threatHits` — reports a threat list hit to Google. */
  async createThreatHit(
    body: ThreatHit,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/v4/threatHits", commonQuery(params), body, options);
  }

  /** `POST /v4/threatListUpdates:fetch` — fetches the most recent threat list updates. */
  async fetchThreatListUpdates(
    body: JsonBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<FetchThreatListUpdatesResponse> {
    return this.request<FetchThreatListUpdatesResponse>(
      "POST",
      "/v4/threatListUpdates:fetch",
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v4/threatLists` — lists the threat lists available for download. */
  async listThreatLists(params: CommonParams = {}, options: RequestOptions = {}): Promise<ListThreatListsResponse> {
    return this.request<ListThreatListsResponse>("GET", "/v4/threatLists", commonQuery(params), undefined, options);
  }

  /** `POST /v4/threatMatches:find` — finds threat entries matching Safe Browsing lists. */
  async findThreatMatches(
    body: JsonBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<FindThreatMatchesResponse> {
    return this.request<FindThreatMatchesResponse>(
      "POST",
      "/v4/threatMatches:find",
      commonQuery(params),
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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
