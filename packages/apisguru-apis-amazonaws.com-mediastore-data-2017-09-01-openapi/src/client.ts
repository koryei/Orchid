/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaStore Data Plane
 * (2017-09-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation is a REST call against the regional
 * `data.mediastore.{region}.amazonaws.com` endpoint; AWS Signature Version 4
 * authorization is supplied by the caller through
 * {@link MediaStoreDataClientConfig.headers}.
 */
import { encodeListPath, encodeObjectPath, encodePathSegment } from "./path";

export { encodeListPath, encodeObjectPath, encodePathSegment };

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MediaStoreDataClient}. */
export interface MediaStoreDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaStoreApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "MediaStoreApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://data.mediastore.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** An object key inside a container, e.g. `premium/canada/mlaw.avi`. */
export type Path = string;
/** Folder path used when listing items. */
export type ListPath = string;
/** Maximum number of results per page (1-1000). */
export type MaxResults = number;
/** Opaque pagination token, valid for 15 minutes. */
export type NextToken = string;
/** HTTP Range header value, e.g. `bytes=0-1023`. */
export type Range = string;
/** MIME type of an object. */
export type ContentType = string;
/** Cache-Control header value for a stored object. */
export type CacheControl = string;
/** Storage class of a stored object. */
export type StorageClass = "TEMPORAL";
/** Whether an object is downloadable while still uploading. */
export type UploadAvailability = "STANDARD" | "STREAMING";
/** Type of a listed entry. */
export type ItemType = "OBJECT" | "FOLDER";
/** Hex ETag of an object. */
export type ETag = string;
/** ISO-8601 timestamp. */
export type TimeStamp = string;
/** SHA-256 digest of a persisted object. */
export type SHA256Hash = string;

/** Metadata entry for a folder or object. */
export interface Item extends JsonObject {
  Name?: string;
  Type?: ItemType;
  ETag?: ETag;
  LastModified?: TimeStamp;
  ContentType?: ContentType;
  ContentLength?: number;
}

/** Response of `ListItems`. */
export interface ListItemsResponse extends JsonObject {
  Items?: Item[];
  NextToken?: NextToken;
}

/** Response of `PutObject`. */
export interface PutObjectResponse extends JsonObject {
  ContentSHA256?: SHA256Hash;
  ETag?: ETag;
  StorageClass?: StorageClass;
}

/** Response of `DeleteObject` (no body fields are defined). */
export type DeleteObjectResponse = JsonObject;

/** Result of `GetObject`: the object bytes plus transport metadata. */
export interface GetObjectResult {
  readonly body: string;
  readonly statusCode: number;
  readonly headers: Headers;
}

/** Result of `DescribeObject`: the object headers plus their parsed values. */
export interface DescribeObjectResult {
  readonly status: number;
  readonly headers: Headers;
  readonly etag: string | undefined;
  readonly contentLength: number | undefined;
  readonly contentType: string | undefined;
  readonly lastModified: string | undefined;
}

/** Parameters of `DeleteObject`. */
export interface DeleteObjectParams {
  path: Path;
}

/** Parameters of `DescribeObject`. */
export interface DescribeObjectParams {
  path: Path;
}

/** Parameters of `GetObject`. */
export interface GetObjectParams {
  path: Path;
  range?: Range;
}

/** Parameters of `PutObject`. */
export interface PutObjectParams {
  path: Path;
  body: string;
  contentType?: ContentType;
  cacheControl?: CacheControl;
  storageClass?: StorageClass;
  uploadAvailability?: UploadAvailability;
}

/** Parameters of `ListItems`. */
export interface ListItemsParams {
  path?: ListPath;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DeleteObject",
  "DescribeObject",
  "GetObject",
  "PutObject",
  "ListItems",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK, with its OpenAPI path template. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: "/{Path}", operationId: "DeleteObject" },
  { method: "HEAD", path: "/{Path}", operationId: "DescribeObject" },
  { method: "GET", path: "/{Path}", operationId: "GetObject" },
  { method: "PUT", path: "/{Path}", operationId: "PutObject" },
  { method: "GET", path: "/", operationId: "ListItems" },
];

/** Rejects header values containing CR or LF (header injection guard). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Renders `pathTemplate`, substituting `{param}` placeholders from
 * `pathParams` through the matching encoder (default: {@link encodePathSegment}).
 */
export function expandPath(
  pathTemplate: string,
  pathParams: Record<string, string | number> = {},
  encoders: Record<string, (value: string | number) => string> = {}
): string {
  return pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const encoder = encoders[key] ?? encodePathSegment;
    return encoder(value);
  });
}

/** Appends defined query parameters to `path`, dropping `undefined` values. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  return path.includes("?") ? `${path}&${qs}` : `${path}?${qs}`;
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["message", "Message", "code", "Code"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return undefined;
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

function headerNumber(headers: Headers, name: string): number | undefined {
  const raw = headers.get(name);
  if (raw === null) {
    return undefined;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Client for the AWS Elemental MediaStore Data Plane.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in {@link MediaStoreDataClient.send} so each endpoint method
 * stays a thin, typed wrapper.
 */
export class MediaStoreDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaStoreDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://data.mediastore.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Issues one HTTP request against MediaStore Data, retrying transient failures. */
  private async send(
    method: string,
    path: string,
    options: {
      headers?: Record<string, string>;
      body?: string;
      request?: RequestOptions;
    } = {}
  ): Promise<RawResponse> {
    const url = this.buildUrl(path);
    const external = options.request?.signal ?? this.signal;
    const headerEntries = { ...(options.headers ?? {}), ...(options.request?.headers ?? {}) };
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(headerEntries)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: options.body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return { status: response.status, ok: true, headers: response.headers, text };
        }
        const parsed = parseBody(text);
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaStoreApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaStoreApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Deletes an object at the specified path. */
  async deleteObject(
    params: DeleteObjectParams,
    request?: RequestOptions
  ): Promise<DeleteObjectResponse> {
    const response = await this.send("DELETE", `/${encodeObjectPath(params.path)}`, { request });
    return parseBody(response.text) as DeleteObjectResponse;
  }

  /** Gets the headers for an object at the specified path. */
  async describeObject(
    params: DescribeObjectParams,
    request?: RequestOptions
  ): Promise<DescribeObjectResult> {
    const response = await this.send("HEAD", `/${encodeObjectPath(params.path)}`, { request });
    return {
      status: response.status,
      headers: response.headers,
      etag: response.headers.get("ETag") ?? undefined,
      contentLength: headerNumber(response.headers, "Content-Length"),
      contentType: response.headers.get("Content-Type") ?? undefined,
      lastModified: response.headers.get("Last-Modified") ?? undefined,
    };
  }

  /** Downloads the object at the specified path, optionally a byte range. */
  async getObject(params: GetObjectParams, request?: RequestOptions): Promise<GetObjectResult> {
    const headers: Record<string, string> = {};
    if (params.range !== undefined) {
      headers["Range"] = params.range;
    }
    const response = await this.send("GET", `/${encodeObjectPath(params.path)}`, {
      headers,
      request,
    });
    const contentType = response.headers.get("Content-Type") ?? "";
    if (contentType.includes("json")) {
      const parsed = parseBody(response.text) as JsonObject;
      const body = parsed["Body"];
      const statusCode = parsed["StatusCode"];
      return {
        body: typeof body === "string" ? body : response.text,
        statusCode: typeof statusCode === "number" ? statusCode : response.status,
        headers: response.headers,
      };
    }
    return { body: response.text, statusCode: response.status, headers: response.headers };
  }

  /** Uploads an object to the specified path. */
  async putObject(
    params: PutObjectParams,
    request?: RequestOptions
  ): Promise<PutObjectResponse> {
    const headers: Record<string, string> = {};
    if (params.contentType !== undefined) {
      headers["Content-Type"] = params.contentType;
    }
    if (params.cacheControl !== undefined) {
      headers["Cache-Control"] = params.cacheControl;
    }
    if (params.storageClass !== undefined) {
      headers["x-amz-storage-class"] = params.storageClass;
    }
    if (params.uploadAvailability !== undefined) {
      headers["x-amz-upload-availability"] = params.uploadAvailability;
    }
    const response = await this.send("PUT", `/${encodeObjectPath(params.path)}`, {
      headers,
      body: JSON.stringify({ Body: params.body }),
      request,
    });
    return parseBody(response.text) as PutObjectResponse;
  }

  /** Lists the metadata entries of folders and objects in the specified folder. */
  async listItems(
    params: ListItemsParams = {},
    request?: RequestOptions
  ): Promise<ListItemsResponse> {
    const path = appendQuery("/", {
      Path: params.path === undefined ? undefined : encodeListPath(params.path),
      MaxResults: params.maxResults,
      NextToken: params.nextToken,
    });
    const response = await this.send("GET", path, { request });
    return parseBody(response.text) as ListItemsResponse;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaStoreDataClientConfig = {}): MediaStoreDataClient {
  return new MediaStoreDataClient(config);
}
