/**
 * Zero-dependency TypeScript SDK for the Google Cloud Asset API
 * (`apisguru-apis-googleapis.com-cloudasset-v1p7beta1-openapi`).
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
  { method: "GET", path: "/v1p7beta1/{name}", operationId: "cloudasset.operations.get" },
  { method: "POST", path: "/v1p7beta1/{parent}:exportAssets", operationId: "cloudasset.exportAssets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google API "common parameters" accepted by every operation. */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent in the `Authorization` header. */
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

/** The canonical gRPC error shape returned by Google APIs. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by `GET /v1p7beta1/{name}`. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Cloud Storage export destination. */
export interface GcsDestination {
  uri?: string;
  uriPrefix?: string;
}

/** BigQuery partition specification. */
export interface PartitionSpec {
  partitionKey?: "PARTITION_KEY_UNSPECIFIED" | "READ_TIME" | "REQUEST_TIME";
}

/** BigQuery export destination. */
export interface BigQueryDestination {
  dataset?: string;
  table?: string;
  force?: boolean;
  partitionSpec?: PartitionSpec;
  separateTablesPerAssetType?: boolean;
}

/** Output configuration for an asset export. */
export interface OutputConfig {
  gcsDestination?: GcsDestination;
  bigqueryDestination?: BigQueryDestination;
}

/** Request body accepted by `POST /v1p7beta1/{parent}:exportAssets`. */
export interface ExportAssetsRequest {
  readTime?: string;
  assetTypes?: readonly string[];
  contentType?:
    | "CONTENT_TYPE_UNSPECIFIED"
    | "RESOURCE"
    | "IAM_POLICY"
    | "ORG_POLICY"
    | "ACCESS_POLICY"
    | "RELATIONSHIP";
  outputConfig?: OutputConfig;
  relationshipTypes?: readonly string[];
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

const DEFAULT_BASE_URL = "https://cloudasset.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const QUERY_KEYS = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  key: "key",
  oauthToken: "oauth_token",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadProtocol: "upload_protocol",
  uploadType: "uploadType",
} as const;

/** Reject header values that would allow CRLF/header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a Google resource name, preserving `/` separators and blocking traversal. */
export function encodeResourcePath(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "") {
        return "";
      }
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function toQuery(params: CommonParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const field of Object.keys(QUERY_KEYS) as (keyof typeof QUERY_KEYS)[]) {
    const value = params[field];
    if (value !== undefined && value !== null && value !== "") {
      query[QUERY_KEYS[field]] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Google Cloud Asset API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const operation = await client.getOperation("projects/123/operations/abc");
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const resolved = path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, token: string): string => {
      const value = pathParams[token];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${token}`);
      }
      return encodeResourcePath(value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1p7beta1/{name}` — latest state of a long-running operation. */
  async getOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("GET", "/v1p7beta1/{name}", { name }, params, undefined, options);
  }

  /** `POST /v1p7beta1/{parent}:exportAssets` — export assets to GCS or BigQuery. */
  async exportAssets(
    parent: string,
    body: ExportAssetsRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1p7beta1/{parent}:exportAssets",
      { parent },
      params,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    params: CommonParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const query = toQuery({ key: this.apiKey, ...params });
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
