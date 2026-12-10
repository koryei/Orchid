/**
 * Zero-dependency TypeScript SDK for the Azure App Configuration data plane
 * (`apisguru-apis-azure.com-appconfiguration-1.0-swagger`).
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
  { method: "GET", path: "/keys", operationId: "GetKeys" },
  { method: "HEAD", path: "/keys", operationId: "CheckKeys" },
  { method: "GET", path: "/kv", operationId: "GetKeyValues" },
  { method: "HEAD", path: "/kv", operationId: "CheckKeyValues" },
  { method: "DELETE", path: "/kv/{key}", operationId: "DeleteKeyValue" },
  { method: "GET", path: "/kv/{key}", operationId: "GetKeyValue" },
  { method: "HEAD", path: "/kv/{key}", operationId: "CheckKeyValue" },
  { method: "PUT", path: "/kv/{key}", operationId: "PutKeyValue" },
  { method: "GET", path: "/labels", operationId: "GetLabels" },
  { method: "HEAD", path: "/labels", operationId: "CheckLabels" },
  { method: "DELETE", path: "/locks/{key}", operationId: "DeleteLock" },
  { method: "PUT", path: "/locks/{key}", operationId: "PutLock" },
  { method: "GET", path: "/revisions", operationId: "GetRevisions" },
  { method: "HEAD", path: "/revisions", operationId: "CheckRevisions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Fields selectable on key-value, revision and key-value item responses. */
export type SelectField =
  | "key"
  | "label"
  | "content_type"
  | "value"
  | "last_modified"
  | "tags"
  | "locked"
  | "etag";

/** Fields selectable on label responses. */
export type LabelSelectField = "name";

/** Azure App Configuration error object. */
export interface ErrorResponse {
  readonly detail?: string;
  readonly name?: string;
  readonly status?: number;
  readonly title?: string;
  readonly type?: string;
}

/** A key resource. */
export interface Key {
  readonly name?: string;
}

/** The result of a key list request. */
export interface KeyListResult {
  readonly "@nextLink"?: string;
  readonly items?: readonly Key[];
}

/** A key-value resource. */
export interface KeyValue {
  readonly content_type?: string;
  readonly etag?: string;
  readonly key?: string;
  readonly label?: string;
  readonly last_modified?: string;
  readonly locked?: boolean;
  readonly tags?: Record<string, string>;
  readonly value?: string;
}

/** The result of a key-value list request. */
export interface KeyValueListResult {
  readonly "@nextLink"?: string;
  readonly items?: readonly KeyValue[];
}

/** A label resource. */
export interface Label {
  readonly name?: string;
}

/** The result of a label list request. */
export interface LabelListResult {
  readonly "@nextLink"?: string;
  readonly items?: readonly Label[];
}

/** Status and headers returned by a HEAD (check) operation. */
export interface HeadResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** `Sync-Token` header for real-time consistency. */
  syncToken?: string;
  /** `Accept-Datetime` header requesting resource state at a point in time. */
  acceptDatetime?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters shared by paged list operations. */
export interface PagedParams extends CommonParams {
  /** Continuation token returned by a previous page. */
  after?: string;
  /** Fields to include in the response. */
  select?: readonly SelectField[];
}

/** Parameters of `GetKeys` / `CheckKeys`. */
export interface KeysParams extends PagedParams {
  /** Filter for the name of the returned keys. */
  name?: string;
}

/** Parameters of `GetKeyValues` / `CheckKeyValues`. */
export interface KeyValuesParams extends PagedParams {
  /** Filter used to match keys. */
  key?: string;
  /** Filter used to match labels. */
  label?: string;
}

/** Parameters of the single key-value item operations. */
export interface KeyValueParams extends CommonParams {
  /** The key of the key-value. */
  key: string;
  /** The label of the key-value. */
  label?: string;
  /** `If-Match` header for optimistic concurrency. */
  ifMatch?: string;
  /** `If-None-Match` header for optimistic concurrency. */
  ifNoneMatch?: string;
  /** Fields to include in the response. */
  select?: readonly SelectField[];
}

/** Parameters of `PutKeyValue`. */
export interface PutKeyValueParams extends KeyValueParams {
  /** The key-value payload to create or update. */
  body?: KeyValue;
}

/** Parameters of the lock operations. */
export interface LockParams extends CommonParams {
  /** The key of the key-value to lock or unlock. */
  key: string;
  /** The label, if any, of the key-value. */
  label?: string;
  /** `If-Match` header for optimistic concurrency. */
  ifMatch?: string;
  /** `If-None-Match` header for optimistic concurrency. */
  ifNoneMatch?: string;
}

/** Parameters of `GetLabels` / `CheckLabels`. */
export interface LabelsParams extends CommonParams {
  /** Filter for the name of the returned labels. */
  name?: string;
  /** Continuation token returned by a previous page. */
  after?: string;
  /** Fields to include in the response. */
  select?: readonly LabelSelectField[];
}

/** Parameters of `GetRevisions` / `CheckRevisions`. */
export interface RevisionsParams extends PagedParams {
  /** Filter used to match keys. */
  key?: string;
  /** Filter used to match labels. */
  label?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

function selectValue(select: readonly string[] | undefined): string | undefined {
  if (select === undefined || select.length === 0) {
    return undefined;
  }
  return select.join(",");
}

/**
 * Typed client for the Azure App Configuration data plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const keys = await client.getKeys({ name: "Max*" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET /keys` — gets a list of keys. */
  async getKeys(params: KeysParams = {}): Promise<KeyListResult> {
    return this.json<KeyListResult>(
      "GET",
      "/keys",
      this.query(params, { name: params.name, After: params.after }),
      this.commonHeaders(params),
      undefined,
      params.signal
    );
  }

  /** `HEAD /keys` — requests the headers and status of the keys resource. */
  async checkKeys(params: KeysParams = {}): Promise<HeadResult> {
    return this.head(
      "/keys",
      this.query(params, { name: params.name, After: params.after }),
      this.commonHeaders(params),
      params.signal
    );
  }

  /** `GET /kv` — gets a list of key-values. */
  async getKeyValues(params: KeyValuesParams = {}): Promise<KeyValueListResult> {
    return this.json<KeyValueListResult>(
      "GET",
      "/kv",
      this.query(params, {
        key: params.key,
        label: params.label,
        After: params.after,
        $Select: selectValue(params.select),
      }),
      this.commonHeaders(params),
      undefined,
      params.signal
    );
  }

  /** `HEAD /kv` — requests the headers and status of the key-values resource. */
  async checkKeyValues(params: KeyValuesParams = {}): Promise<HeadResult> {
    return this.head(
      "/kv",
      this.query(params, {
        key: params.key,
        label: params.label,
        After: params.after,
        $Select: selectValue(params.select),
      }),
      this.commonHeaders(params),
      params.signal
    );
  }

  /** `GET /kv/{key}` — gets a single key-value. */
  async getKeyValue(params: KeyValueParams): Promise<KeyValue> {
    return this.json<KeyValue>(
      "GET",
      this.itemPath(params.key),
      this.query(params, { label: params.label, $Select: selectValue(params.select) }),
      this.commonHeaders(params, params.ifMatch, params.ifNoneMatch),
      undefined,
      params.signal
    );
  }

  /** `HEAD /kv/{key}` — requests the headers and status of a single key-value. */
  async checkKeyValue(params: KeyValueParams): Promise<HeadResult> {
    return this.head(
      this.itemPath(params.key),
      this.query(params, { label: params.label, $Select: selectValue(params.select) }),
      this.commonHeaders(params, params.ifMatch, params.ifNoneMatch),
      params.signal
    );
  }

  /** `PUT /kv/{key}` — creates a key-value. */
  async putKeyValue(params: PutKeyValueParams): Promise<KeyValue> {
    return this.json<KeyValue>(
      "PUT",
      this.itemPath(params.key),
      this.query(params, { label: params.label }),
      this.commonHeaders(params, params.ifMatch, params.ifNoneMatch),
      params.body,
      params.signal
    );
  }

  /** `DELETE /kv/{key}` — deletes a key-value. */
  async deleteKeyValue(params: KeyValueParams): Promise<KeyValue | undefined> {
    return this.json<KeyValue | undefined>(
      "DELETE",
      this.itemPath(params.key),
      this.query(params, { label: params.label }),
      this.commonHeaders(params, params.ifMatch, params.ifNoneMatch),
      undefined,
      params.signal
    );
  }

  /** `GET /labels` — gets a list of labels. */
  async getLabels(params: LabelsParams = {}): Promise<LabelListResult> {
    return this.json<LabelListResult>(
      "GET",
      "/labels",
      this.query(params, {
        name: params.name,
        After: params.after,
        $Select: selectValue(params.select),
      }),
      this.commonHeaders(params),
      undefined,
      params.signal
    );
  }

  /** `HEAD /labels` — requests the headers and status of the labels resource. */
  async checkLabels(params: LabelsParams = {}): Promise<HeadResult> {
    return this.head(
      "/labels",
      this.query(params, {
        name: params.name,
        After: params.after,
        $Select: selectValue(params.select),
      }),
      this.commonHeaders(params),
      params.signal
    );
  }

  /** `PUT /locks/{key}` — locks a key-value. */
  async putLock(params: LockParams): Promise<KeyValue> {
    return this.json<KeyValue>(
      "PUT",
      this.lockPath(params.key),
      this.query(params, { label: params.label }),
      this.commonHeaders(params, params.ifMatch, params.ifNoneMatch),
      undefined,
      params.signal
    );
  }

  /** `DELETE /locks/{key}` — unlocks a key-value. */
  async deleteLock(params: LockParams): Promise<KeyValue> {
    return this.json<KeyValue>(
      "DELETE",
      this.lockPath(params.key),
      this.query(params, { label: params.label }),
      this.commonHeaders(params, params.ifMatch, params.ifNoneMatch),
      undefined,
      params.signal
    );
  }

  /** `GET /revisions` — gets a list of key-value revisions. */
  async getRevisions(params: RevisionsParams = {}): Promise<KeyValueListResult> {
    return this.json<KeyValueListResult>(
      "GET",
      "/revisions",
      this.query(params, {
        key: params.key,
        label: params.label,
        After: params.after,
        $Select: selectValue(params.select),
      }),
      this.commonHeaders(params),
      undefined,
      params.signal
    );
  }

  /** `HEAD /revisions` — requests the headers and status of the revisions resource. */
  async checkRevisions(params: RevisionsParams = {}): Promise<HeadResult> {
    return this.head(
      "/revisions",
      this.query(params, {
        key: params.key,
        label: params.label,
        After: params.after,
        $Select: selectValue(params.select),
      }),
      this.commonHeaders(params),
      params.signal
    );
  }

  private itemPath(key: string): string {
    return `/kv/${encodeSegment(key, "key")}`;
  }

  private lockPath(key: string): string {
    return `/locks/${encodeSegment(key, "key")}`;
  }

  private query(
    params: CommonParams,
    extra: Record<string, QueryValue>
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private commonHeaders(
    params: CommonParams,
    ifMatch?: string,
    ifNoneMatch?: string
  ): Record<string, string | undefined> {
    return {
      "Sync-Token": params.syncToken,
      "Accept-Datetime": params.acceptDatetime,
      "If-Match": ifMatch,
      "If-None-Match": ifNoneMatch,
    };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    headers: Record<string, string | undefined>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, headers, body, signal);
    return decode<T>(await response.text());
  }

  private async head(
    path: string,
    query: Record<string, QueryValue>,
    headers: Record<string, string | undefined>,
    signal: AbortSignal | undefined
  ): Promise<HeadResult> {
    const response = await this.send("HEAD", path, query, headers, undefined, signal);
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    queryHeaders: Record<string, string | undefined>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(queryHeaders)) {
          if (value !== undefined && value !== "") {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
