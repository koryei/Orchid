/**
 * Zero-dependency TypeScript SDK for the Cloud Trace API v2
 * (`apisguru-apis-googleapis.com-cloudtrace-v2-openapi`).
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
  { method: "POST", path: "/v2/{name}", operationId: "cloudtrace.projects.traces.spans.createSpan" },
  {
    method: "POST",
    path: "/v2/{name}/traces:batchWrite",
    operationId: "cloudtrace.projects.traces.batchWrite",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** `$.xgafv` query parameter values. */
export type Xgafv = "1" | "2";

/** `alt` query parameter values. */
export type Alt = "json" | "media" | "proto";

/** Google API common query parameters shared by every operation. */
export interface CommonParams {
  readonly xgafv?: Xgafv;
  readonly accessToken?: string;
  readonly alt?: Alt;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** A string that might be shortened to a specified length. */
export interface TruncatableString {
  readonly value?: string;
  readonly truncatedByteCount?: number;
}

/** The allowed types for a value in a key/value attribute. */
export interface AttributeValue {
  readonly boolValue?: boolean;
  readonly intValue?: string;
  readonly stringValue?: TruncatableString;
}

/** A set of attributes as key-value pairs. */
export interface Attributes {
  readonly attributeMap?: Record<string, AttributeValue>;
  readonly droppedAttributesCount?: number;
}

/** Text annotation with a set of attributes. */
export interface Annotation {
  readonly attributes?: Attributes;
  readonly description?: TruncatableString;
}

/** A pointer from the current span to another span. */
export interface Link {
  readonly attributes?: Attributes;
  readonly spanId?: string;
  readonly traceId?: string;
  readonly type?: "TYPE_UNSPECIFIED" | "CHILD_LINKED_SPAN" | "PARENT_LINKED_SPAN";
}

/** A collection of links. */
export interface Links {
  readonly droppedLinksCount?: number;
  readonly link?: readonly Link[];
}

/** An event describing a message sent/received between spans. */
export interface MessageEvent {
  readonly compressedSizeBytes?: string;
  readonly id?: string;
  readonly type?: "TYPE_UNSPECIFIED" | "SENT" | "RECEIVED";
  readonly uncompressedSizeBytes?: string;
}

/** A time-stamped annotation or message event in a span. */
export interface TimeEvent {
  readonly annotation?: Annotation;
  readonly messageEvent?: MessageEvent;
  readonly time?: string;
}

/** A collection of time events. */
export interface TimeEvents {
  readonly droppedAnnotationsCount?: number;
  readonly droppedMessageEventsCount?: number;
  readonly timeEvent?: readonly TimeEvent[];
}

/** Binary module. */
export interface Module {
  readonly buildId?: TruncatableString;
  readonly module?: TruncatableString;
}

/** Represents a single stack frame in a stack trace. */
export interface StackFrame {
  readonly columnNumber?: string;
  readonly fileName?: TruncatableString;
  readonly functionName?: TruncatableString;
  readonly lineNumber?: string;
  readonly loadModule?: Module;
  readonly originalFunctionName?: TruncatableString;
  readonly sourceVersion?: TruncatableString;
}

/** A collection of stack frames, which can be truncated. */
export interface StackFrames {
  readonly droppedFramesCount?: number;
  readonly frame?: readonly StackFrame[];
}

/** A call stack appearing in a trace. */
export interface StackTrace {
  readonly stackFrames?: StackFrames;
  readonly stackTraceHashId?: string;
}

/** The logical error model used by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** Distinguishes spans generated in a particular context. */
export type SpanKind =
  | "SPAN_KIND_UNSPECIFIED"
  | "INTERNAL"
  | "SERVER"
  | "CLIENT"
  | "PRODUCER"
  | "CONSUMER";

/** A span represents a single operation within a trace. */
export interface Span {
  readonly attributes?: Attributes;
  readonly childSpanCount?: number;
  readonly displayName?: TruncatableString;
  readonly endTime?: string;
  readonly links?: Links;
  readonly name?: string;
  readonly parentSpanId?: string;
  readonly sameProcessAsParentSpan?: boolean;
  readonly spanId?: string;
  readonly spanKind?: SpanKind;
  readonly stackTrace?: StackTrace;
  readonly startTime?: string;
  readonly status?: Status;
  readonly timeEvents?: TimeEvents;
}

/** The request message for the `BatchWriteSpans` method. */
export interface BatchWriteSpansRequest {
  readonly spans?: readonly Span[];
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Parameters accepted by {@link CloudTraceClient.createSpan}. */
export interface CreateSpanParams extends CommonParams {
  /** Required. `projects/[PROJECT_ID]/traces/[TRACE_ID]/spans/[SPAN_ID]`. */
  readonly name: string;
  /** The span to create. */
  readonly body?: Span;
}

/** Parameters accepted by {@link CloudTraceClient.batchWrite}. */
export interface BatchWriteParams extends CommonParams {
  /** Required. The project name, `projects/[PROJECT_ID]`. */
  readonly name: string;
  /** The spans to write. */
  readonly body?: BatchWriteSpansRequest;
}

/** Constructor options for {@link CloudTraceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 bearer token. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://cloudtrace.googleapis.com";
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

function encodePathSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/gi, "/").replace(/%3A/gi, ":");
}

function commonQuery(params: CommonParams, apiKey?: string, accessToken?: string): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken ?? accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Cloud Trace API v2.
 *
 * @example
 * const client = new CloudTraceClient({ accessToken });
 * await client.batchWrite({ name: "projects/my-project", body: { spans: [] } });
 */
export class CloudTraceClient {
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

  /** `POST /v2/{name}` — creates a new span. */
  async createSpan(params: CreateSpanParams, options: RequestOptions = {}): Promise<Span> {
    return this.request<Span>(
      "POST",
      `/v2/${encodePathSegment(params.name)}`,
      commonQuery(params, this.apiKey, this.accessToken),
      params.body,
      options
    );
  }

  /** `POST /v2/{name}/traces:batchWrite` — batch writes spans to new or existing traces. */
  async batchWrite(params: BatchWriteParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      `/v2/${encodePathSegment(params.name)}/traces:batchWrite`,
      commonQuery(params, this.apiKey, this.accessToken),
      params.body,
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

/** Convenience factory mirroring `new CloudTraceClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudTraceClient {
  return new CloudTraceClient(options);
}
