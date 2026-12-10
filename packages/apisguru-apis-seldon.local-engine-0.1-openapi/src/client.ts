/**
 * Zero-dependency TypeScript SDK for the Seldon External API
 * (`apisguru-apis-seldon.local-engine-0.1-openapi`).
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
  {
    method: "POST",
    path: "/seldon/{namespace}/{deployment}/api/v1.0/feedback",
    operationId: "SendFeedback",
  },
  {
    method: "POST",
    path: "/seldon/{namespace}/{deployment}/api/v1.0/predictions",
    operationId: "Predict",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form value used by `AnyValue` fields of the Seldon payloads. */
export type AnyValue = unknown;

/** Seldon metric kind. */
export type MetricType = "COUNTER" | "GAUGE" | "TIMER";

/** Seldon message status flag. */
export type StatusStatusFlag = "SUCCESS" | "FAILURE";

/** Nested tensor payload. */
export interface Tensor {
  shape?: number[];
  values?: number[];
}

/** One dimension of a TensorFlow tensor shape. */
export interface TensorShapeProtoDim {
  name?: string;
  size?: string;
}

/** TensorFlow tensor shape. */
export interface TensorflowTensorShapeProto {
  dim?: TensorShapeProtoDim[];
  unknown_rank?: boolean;
}

/** TensorFlow resource handle. */
export interface TensorflowResourceHandleProto {
  container?: string;
  device?: string;
  hash_code?: string;
  maybe_type_name?: string;
  name?: string;
}

/** TensorFlow variant tensor data. */
export interface TensorflowVariantTensorDataProto {
  metadata?: string;
  tensors?: TensorflowTensorProto[];
  type_name?: string;
}

/** TensorFlow tensor protocol buffer (open-ended protobuf payload). */
export interface TensorflowTensorProto {
  bool_val?: boolean[];
  dcomplex_val?: number[];
  double_val?: number[];
  dtype?: string;
  float_val?: number[];
  half_val?: number[];
  int64_val?: string[];
  int_val?: number[];
  resource_handle_val?: TensorflowResourceHandleProto[];
  scomplex_val?: number[];
  string_val?: string[];
  tensor_content?: string;
  tensor_shape?: TensorflowTensorShapeProto;
  uint32_val?: number[];
  uint64_val?: string[];
  variant_val?: TensorflowVariantTensorDataProto[];
  version_number?: number;
}

/** Structured data section of a {@link SeldonMessage}. */
export interface DefaultData {
  names?: string[];
  ndarray?: AnyValue[];
  tensor?: Tensor;
  tftensor?: TensorflowTensorProto | Record<string, unknown>;
}

/** One metric attached to {@link Meta}. */
export interface Metric {
  key?: string;
  type?: MetricType;
  value?: number;
}

/** Metadata section of a {@link SeldonMessage}. */
export interface Meta {
  metrics?: Metric[];
  puid?: string;
  requestPath?: Record<string, string>;
  routing?: Record<string, number>;
  tags?: Record<string, AnyValue>;
}

/** Status section of a {@link SeldonMessage}. */
export interface Status {
  code?: number;
  info?: string;
  reason?: string;
  status?: StatusStatusFlag;
}

/** The core Seldon request/response envelope. */
export interface SeldonMessage {
  binData?: string;
  data?: DefaultData;
  meta?: Meta;
  status?: Status;
  strData?: string;
}

/** A batch of Seldon messages. */
export interface SeldonMessageList {
  seldonMessages?: SeldonMessage[];
}

/** Feedback payload accepted by `POST .../api/v1.0/feedback`. */
export interface Feedback {
  request?: SeldonMessage;
  response?: SeldonMessage;
  reward?: number;
  truth?: SeldonMessage;
}

/** Constructor options for {@link SeldonClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent through the `HTTPBearer` security scheme. */
  token?: string;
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

/** Per-call options for {@link SeldonClient.predict}. */
export interface PredictOptions extends RequestOptions {
  /** Overrides the Content-Type inferred from the payload. */
  contentType?: string;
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

const DEFAULT_BASE_URL = "http://seldon.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTENT_TYPE_PATTERN =
  /^(?:application\/json|application\/octet-stream|text\/[a-z0-9][a-z0-9.+-]*)(?:;\s*charset=[a-z0-9-]+)?$/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === "..") {
    throw new Error("Invalid path parameter (traversal blocked)");
  }
  if (/[/\\?#\u0000-\u001f]/.test(value)) {
    throw new Error("Invalid character in path parameter");
  }
  return encodeURIComponent(value);
}

function assertContentType(value: string): string {
  if (!CONTENT_TYPE_PATTERN.test(value)) {
    throw new Error(`Unsupported content type: ${value}`);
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

function toArrayBuffer(body: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(body.byteLength);
  new Uint8Array(buffer).set(body);
  return buffer;
}

function serializeBody(body: SeldonMessage | Feedback | string | Uint8Array): {
  payload: BodyInit;
  contentType: string;
} {
  if (typeof body === "string") {
    return { payload: body, contentType: "text/plain" };
  }
  if (body instanceof Uint8Array) {
    return { payload: toArrayBuffer(body), contentType: "application/octet-stream" };
  }
  return { payload: JSON.stringify(body), contentType: "application/json" };
}

/**
 * Typed client for the Seldon External API.
 *
 * @example
 * const client = new SeldonClient({ token: process.env.SELDON_TOKEN });
 * const reply = await client.predict("default", "mock-classifier", {
 *   data: { names: ["feature1"], tensor: { shape: [1, 1], values: [1] } },
 * });
 */
export class SeldonClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      throw new Error("Path must be absolute (start with '/')");
    }
    if (path.startsWith("//") || path.includes("\\") || /(^|\/)\.\.?(\/|$)/.test(path)) {
      throw new Error("Invalid path (traversal blocked)");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path}`);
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

  /** `POST .../api/v1.0/predictions` — run inference against a deployment. */
  async predict(
    namespace: string,
    deployment: string,
    body: SeldonMessage | string | Uint8Array,
    options: PredictOptions = {}
  ): Promise<SeldonMessage> {
    const serialized = serializeBody(body);
    return this.send<SeldonMessage>(
      "POST",
      SeldonClient.pathFor(namespace, deployment, "/api/v1.0/predictions"),
      serialized.payload,
      options.contentType ?? serialized.contentType,
      options
    );
  }

  /** `POST .../api/v1.0/feedback` — report reward/truth for an earlier prediction. */
  async feedback(
    namespace: string,
    deployment: string,
    body: Feedback,
    options: RequestOptions = {}
  ): Promise<SeldonMessage> {
    const serialized = serializeBody(body);
    return this.send<SeldonMessage>(
      "POST",
      SeldonClient.pathFor(namespace, deployment, "/api/v1.0/feedback"),
      serialized.payload,
      serialized.contentType,
      options
    );
  }

  private static pathFor(namespace: string, deployment: string, suffix: string): string {
    return `/seldon/${encodePathSegment(namespace)}/${encodePathSegment(deployment)}${suffix}`;
  }

  private buildHeaders(contentType: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
    }
    headers.set("Accept", "application/json");
    if (contentType !== undefined) {
      headers.set("Content-Type", assertContentType(contentType));
    }
    return headers;
  }

  private async send<T>(
    method: string,
    path: string,
    payload: BodyInit,
    contentType: string,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const headers = this.buildHeaders(contentType);
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      if (options.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }

      try {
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
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new SeldonClient(options)`. */
export function createClient(options: ClientOptions = {}): SeldonClient {
  return new SeldonClient(options);
}
