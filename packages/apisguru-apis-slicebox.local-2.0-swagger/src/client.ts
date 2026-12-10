/**
 * Zero-dependency TypeScript SDK for the Slicebox API
 * (`apisguru-apis-slicebox.local-2.0-swagger`) covering 100% of the
 * operations of the OpenAPI document.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP methods used by the Slicebox API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Raw `[method, path]` table mirroring the OpenAPI document exactly. */
const OPERATIONS = [
  ["POST", "/anonymization/anonymize"],
  ["GET", "/anonymization/keys"],
  ["GET", "/anonymization/keys/export/csv"],
  ["POST", "/anonymization/keys/query"],
  ["DELETE", "/anonymization/keys/{id}"],
  ["GET", "/anonymization/keys/{id}"],
  ["GET", "/anonymization/keys/{id}/keyvalues"],
  ["GET", "/anonymization/options"],
  ["GET", "/boxes"],
  ["POST", "/boxes/connect"],
  ["POST", "/boxes/createconnection"],
  ["GET", "/boxes/incoming"],
  ["DELETE", "/boxes/incoming/{id}"],
  ["GET", "/boxes/incoming/{id}/images"],
  ["GET", "/boxes/outgoing"],
  ["DELETE", "/boxes/outgoing/{id}"],
  ["GET", "/boxes/outgoing/{id}/images"],
  ["DELETE", "/boxes/{id}"],
  ["POST", "/boxes/{id}/send"],
  ["GET", "/destinations"],
  ["GET", "/directorywatches"],
  ["POST", "/directorywatches"],
  ["DELETE", "/directorywatches/{id}"],
  ["GET", "/filtering/associations"],
  ["POST", "/filtering/associations"],
  ["DELETE", "/filtering/associations/{id}"],
  ["GET", "/filtering/filters"],
  ["POST", "/filtering/filters"],
  ["DELETE", "/filtering/filters/{id}"],
  ["GET", "/filtering/filters/{id}/tagpaths"],
  ["POST", "/filtering/filters/{id}/tagpaths"],
  ["DELETE", "/filtering/filters/{id}/tagpaths/{tagpathid}"],
  ["DELETE", "/forwarding/rule/{id}"],
  ["GET", "/forwarding/rules"],
  ["POST", "/forwarding/rules"],
  ["POST", "/images"],
  ["POST", "/images/delete"],
  ["GET", "/images/export"],
  ["POST", "/images/export"],
  ["POST", "/images/jpeg"],
  ["DELETE", "/images/{id}"],
  ["GET", "/images/{id}"],
  ["PUT", "/images/{id}/anonymize"],
  ["POST", "/images/{id}/anonymized"],
  ["GET", "/images/{id}/attributes"],
  ["GET", "/images/{id}/imageinformation"],
  ["PUT", "/images/{id}/modify"],
  ["GET", "/images/{id}/png"],
  ["GET", "/import/sessions"],
  ["POST", "/import/sessions"],
  ["DELETE", "/import/sessions/{id}"],
  ["GET", "/import/sessions/{id}"],
  ["GET", "/import/sessions/{id}/images"],
  ["POST", "/import/sessions/{id}/images"],
  ["DELETE", "/log"],
  ["GET", "/log"],
  ["DELETE", "/log/{id}"],
  ["GET", "/metadata/flatseries"],
  ["POST", "/metadata/flatseries/query"],
  ["GET", "/metadata/flatseries/{id}"],
  ["GET", "/metadata/images"],
  ["POST", "/metadata/images/query"],
  ["GET", "/metadata/images/{id}"],
  ["GET", "/metadata/patients"],
  ["POST", "/metadata/patients/query"],
  ["GET", "/metadata/patients/{id}"],
  ["GET", "/metadata/patients/{id}/images"],
  ["GET", "/metadata/series"],
  ["POST", "/metadata/series/query"],
  ["GET", "/metadata/series/{id}"],
  ["GET", "/metadata/series/{id}/seriestags"],
  ["POST", "/metadata/series/{id}/seriestags"],
  ["DELETE", "/metadata/series/{id}/seriestypes"],
  ["GET", "/metadata/series/{id}/seriestypes"],
  ["GET", "/metadata/series/{id}/source"],
  ["DELETE", "/metadata/series/{seriesId}/seriestags/{seriesTagId}"],
  ["DELETE", "/metadata/series/{seriesId}/seriestypes/{seriesTypeId}"],
  ["PUT", "/metadata/series/{seriesId}/seriestypes/{seriesTypeId}"],
  ["GET", "/metadata/seriestags"],
  ["GET", "/metadata/studies"],
  ["POST", "/metadata/studies/query"],
  ["GET", "/metadata/studies/{id}"],
  ["GET", "/metadata/studies/{id}/images"],
  ["GET", "/scps"],
  ["POST", "/scps"],
  ["DELETE", "/scps/{id}"],
  ["GET", "/scus"],
  ["POST", "/scus"],
  ["DELETE", "/scus/{id}"],
  ["POST", "/scus/{id}/send"],
  ["GET", "/seriestypes"],
  ["POST", "/seriestypes"],
  ["GET", "/seriestypes/rules"],
  ["POST", "/seriestypes/rules"],
  ["GET", "/seriestypes/rules/updatestatus"],
  ["DELETE", "/seriestypes/rules/{id}"],
  ["GET", "/seriestypes/rules/{id}/attributes"],
  ["POST", "/seriestypes/rules/{id}/attributes"],
  ["DELETE", "/seriestypes/rules/{ruleId}/attributes/{attributeId}"],
  ["POST", "/seriestypes/series/query"],
  ["DELETE", "/seriestypes/{id}"],
  ["PUT", "/seriestypes/{id}"],
  ["GET", "/sources"],
  ["GET", "/system/health"],
  ["POST", "/system/stop"],
  ["POST", "/transactions/{token}/image"],
  ["GET", "/transactions/{token}/outgoing"],
  ["POST", "/transactions/{token}/outgoing/done"],
  ["POST", "/transactions/{token}/outgoing/failed"],
  ["GET", "/transactions/{token}/outgoing/poll"],
  ["GET", "/transactions/{token}/status"],
  ["PUT", "/transactions/{token}/status"],
  ["GET", "/users"],
  ["POST", "/users"],
  ["GET", "/users/current"],
  ["POST", "/users/login"],
  ["POST", "/users/logout"],
  ["DELETE", "/users/{id}"],
] as const satisfies readonly (readonly [HttpMethod, string])[];

/** Every path defined in the OpenAPI document. */
export type ApiPath = (typeof OPERATIONS)[number][1];

/** Names of the `{placeholders}` of a path template. */
export type PathParamNames<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PathParamNames<Rest>
  : never;

/** Path parameter values for a given path template. */
type PathParams<P extends string> = [PathParamNames<P>] extends [never]
  ? { path?: undefined }
  : { path: { [K in PathParamNames<P>]: string | number } };

/** Parameters accepted by {@link SliceboxClient.call} for a given path. */
export type CallParams<P extends string> = PathParams<P> & {
  query?: Readonly<Record<string, QueryValue>>;
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
  signal?: AbortSignal;
};

/** Per-request options accepted by {@link SliceboxClient.request}. */
export interface RequestOptions {
  pathParams?: Readonly<Record<string, string | number>>;
  query?: Readonly<Record<string, QueryValue>>;
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
  signal?: AbortSignal;
}

function toOperationId(method: string, path: string): string {
  const slug = path
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${slug}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path]) => ({
  method,
  path,
  operationId: toOperationId(method, path),
}));

/** Constructor options for {@link SliceboxClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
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

const DEFAULT_BASE_URL = "http://slicebox.local/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeader(value: string): string {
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

function fillPath(template: string, values?: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

interface EncodedBody {
  readonly payload: BodyInit | undefined;
  readonly contentType: string | undefined;
}

function encodeBody(body: unknown): EncodedBody {
  if (body === undefined || body === null) {
    return { payload: undefined, contentType: undefined };
  }
  if (typeof body === "string") {
    return { payload: body, contentType: "text/plain; charset=utf-8" };
  }
  if (body instanceof FormData) {
    return { payload: body, contentType: undefined };
  }
  if (body instanceof Blob) {
    return { payload: body, contentType: "application/octet-stream" };
  }
  if (body instanceof ArrayBuffer) {
    return { payload: body, contentType: "application/octet-stream" };
  }
  if (ArrayBuffer.isView(body)) {
    const bytes = Uint8Array.from(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
    return { payload: bytes, contentType: "application/octet-stream" };
  }
  return { payload: JSON.stringify(body), contentType: "application/json" };
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205 || response.status === 304) {
    return undefined;
  }
  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("json")) {
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }
  if (contentType.startsWith("text/") || contentType.includes("csv") || contentType.includes("xml")) {
    return response.text();
  }
  if (contentType.length === 0) {
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return response.arrayBuffer();
}

async function safeBody(response: Response): Promise<unknown> {
  try {
    return await readBody(response);
  } catch (error) {
    return error instanceof Error ? error.message : undefined;
  }
}

/**
 * Typed client for the Slicebox API.
 *
 * @example
 * const client = new SliceboxClient({ baseUrl: "http://slicebox.local/api" });
 * const patients = await client.call("GET", "/metadata/patients", { query: { count: 5 } });
 */
export class SliceboxClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    template: string,
    pathParams?: Readonly<Record<string, string | number>>,
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(template, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** Execute one operation of the OpenAPI document with typed path parameters. */
  async call<P extends ApiPath>(method: HttpMethod, path: P, params?: CallParams<P>): Promise<unknown> {
    const options = (params ?? {}) as CallParams<P> & RequestOptions;
    return this.request(method, path, {
      pathParams: options.path,
      query: options.query,
      body: options.body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** Execute one operation with an untyped (runtime-validated) path string. */
  async request(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const encoded = encodeBody(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeader(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (encoded.contentType !== undefined && !headers.has("Content-Type")) {
          headers.set("Content-Type", encoded.contentType);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (encoded.payload !== undefined) {
          init.body = encoded.payload;
        }

        const response = await this.fetchFn(url, init);
        if (!response.ok) {
          const detail = await safeBody(response);
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, detail);
        }
        return await readBody(response);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.backoff(attempt));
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

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return this.backoff(attempt);
  }
}

/** Convenience factory mirroring `new SliceboxClient(options)`. */
export function createClient(options: ClientOptions = {}): SliceboxClient {
  return new SliceboxClient(options);
}
