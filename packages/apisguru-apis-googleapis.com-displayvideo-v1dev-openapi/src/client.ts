/**
 * Zero-dependency TypeScript SDK for the Display & Video 360 API
 * (`apisguru-apis-googleapis.com-displayvideo-v1dev-openapi`).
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
  { method: "GET", path: "/download/{resourceName}", operationId: "displayvideo.media.download" },
  { method: "POST", path: "/media/{resourceName}", operationId: "displayvideo.media.upload" },
  { method: "GET", path: "/v1dev/{name}", operationId: "displayvideo.sdfdownloadtasks.operations.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Media resource returned by the download and upload operations. */
export interface GoogleBytestreamMedia {
  resourceName?: string;
}

/** Logical error model used by Google APIs (`google.rpc.Status`). */
export interface OperationStatus {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** Alias matching the schema name in the OpenAPI document. */
export type Status = OperationStatus;

/** A long-running operation returned by the SDF download task poller. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: OperationStatus;
  response?: Record<string, unknown>;
}

/** Query parameters shared by every operation of the API. */
export interface GoogleCommonParams {
  /** `$.xgafv` — V1 error format. */
  dollarXgafv?: "1" | "2";
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: "json" | "media" | "proto";
  /** `callback` — JSONP callback name. */
  callback?: string;
  /** `fields` — selector for a partial response. */
  fields?: string;
  /** `key` — API key identifying the project. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — indented response bodies. */
  prettyPrint?: boolean;
  /** `quotaUser` — arbitrary quota identity (max 40 characters). */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol, e.g. `raw` or `multipart`. */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol, e.g. `media` or `multipart`. */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.downloadMedia}. */
export interface DownloadMediaParams extends GoogleCommonParams {
  /** Name of the media being downloaded (`ReadRequest.resource_name`). */
  resourceName: string;
}

/** Raw payload accepted by {@link OrchidClient.uploadMedia}. */
export type UploadBody = string | ArrayBuffer | ArrayBufferView | Blob;

/** Parameters accepted by {@link OrchidClient.uploadMedia}. */
export interface UploadMediaParams extends GoogleCommonParams {
  /** Name of the media being uploaded. */
  resourceName: string;
  /** Media payload sent as `application/octet-stream`. */
  body: UploadBody;
  /** Content type of the payload (default `application/octet-stream`). */
  contentType?: string;
}

/** Parameters accepted by {@link OrchidClient.getOperation}. */
export interface GetOperationParams extends GoogleCommonParams {
  /** The name of the operation resource. */
  name: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as a bearer token and `access_token`. */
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
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://displayvideo.googleapis.com";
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Encode a resource name while keeping its `/` hierarchy and blocking traversal. */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const raw = values[key];
    if (raw === undefined || raw.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(raw);
  });
}

function buildQuery(params: GoogleCommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toMedia(value: unknown): GoogleBytestreamMedia {
  if (!isRecord(value)) {
    return {};
  }
  const resourceName = value["resourceName"];
  return typeof resourceName === "string" ? { resourceName } : {};
}

function toOperationStatus(value: Record<string, unknown>): OperationStatus {
  const status: OperationStatus = {};
  const code = value["code"];
  const message = value["message"];
  const details = value["details"];
  if (typeof code === "number") status.code = code;
  if (typeof message === "string") status.message = message;
  if (Array.isArray(details)) status.details = details.filter(isRecord);
  return status;
}

function toOperation(value: unknown): Operation {
  if (!isRecord(value)) {
    return {};
  }
  const operation: Operation = {};
  const name = value["name"];
  const metadata = value["metadata"];
  const done = value["done"];
  const error = value["error"];
  const response = value["response"];
  if (typeof name === "string") operation.name = name;
  if (isRecord(metadata)) operation.metadata = metadata;
  if (typeof done === "boolean") operation.done = done;
  if (isRecord(error)) operation.error = toOperationStatus(error);
  if (isRecord(response)) operation.response = response;
  return operation;
}

/**
 * Typed client for the Display & Video 360 API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const operation = await client.getOperation({ name: "operations/abc" });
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

  /** `GET /download/{resourceName}` — downloads media (`alt=media` required). */
  async downloadMedia(
    params: DownloadMediaParams,
    options: RequestOptions = {}
  ): Promise<GoogleBytestreamMedia> {
    const path = expandPath("/download/{resourceName}", { resourceName: params.resourceName });
    const query = this.withCredentials(buildQuery(params));
    const parsed = await this.request("GET", path, query, undefined, options);
    return toMedia(parsed);
  }

  /** `POST /media/{resourceName}` — uploads media (`uploadType=media` required). */
  async uploadMedia(
    params: UploadMediaParams,
    options: RequestOptions = {}
  ): Promise<GoogleBytestreamMedia> {
    const path = expandPath("/media/{resourceName}", { resourceName: params.resourceName });
    const query = this.withCredentials(buildQuery(params));
    const headers: Record<string, string> = {
      "Content-Type": params.contentType ?? "application/octet-stream",
    };
    const parsed = await this.request("POST", path, query, params.body, {
      ...options,
      headers: { ...headers, ...(options.headers ?? {}) },
    });
    return toMedia(parsed);
  }

  /** `GET /v1dev/{name}` — latest state of an SDF download task operation. */
  async getOperation(
    params: GetOperationParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = expandPath("/v1dev/{name}", { name: params.name });
    const query = this.withCredentials(buildQuery(params));
    const parsed = await this.request("GET", path, query, undefined, options);
    return toOperation(parsed);
  }

  private withCredentials(query: Record<string, QueryValue>): Record<string, QueryValue> {
    return {
      ...query,
      key: query["key"] ?? this.apiKey,
      access_token: query["access_token"] ?? this.accessToken,
    };
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: UploadBody | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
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
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body as BodyInit;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
