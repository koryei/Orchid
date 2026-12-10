/**
 * Zero-dependency TypeScript SDK for the Seldon Core external wrapper API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 *
 * Every operation is reachable either through a typed convenience method or
 * through the generic {@link SeldonClient.request} entry point.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Tensor {
  shape?: number[];
  values?: number[];
}

export interface TfTensorShapeDim {
  name?: string;
  size?: string;
}

export interface TfTensorShape {
  dim?: TfTensorShapeDim[];
  unknown_rank?: boolean;
}

export interface TfTensor {
  dtype?: string;
  tensor_shape?: TfTensorShape;
  version_number?: number;
  float_val?: number[];
  double_val?: number[];
  int_val?: number[];
  int64_val?: string[];
  string_val?: string[];
  tensor_content?: string;
}

export interface DefaultData {
  names?: string[];
  ndarry?: unknown[];
  tensor?: Tensor;
  tftensor?: TfTensor;
}

export type MetricType = "COUNTER" | "GAUGE" | "TIMER";

export interface Metric {
  key?: string;
  type?: MetricType;
  value?: number;
}

export interface Meta {
  metrics?: Metric[];
  puid?: string;
  requestPath?: Record<string, string>;
  routing?: Record<string, number>;
  tags?: Record<string, unknown>;
}

export type StatusFlag = "SUCCESS" | "FAILURE";

export interface Status {
  code?: number;
  info?: string;
  reason?: string;
  status?: StatusFlag;
}

export interface SeldonMessage {
  binData?: string;
  data?: DefaultData;
  meta?: Meta;
  status?: Status;
  strData?: string;
}

export interface SeldonMessageList {
  seldonMessages?: SeldonMessage[];
}

export interface Feedback {
  request?: SeldonMessage;
  response?: SeldonMessage;
  reward?: number;
  truth?: SeldonMessage;
}

export type HttpMethod = "GET" | "POST";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface RequestSpec {
  method: HttpMethod;
  path: string;
  query?: Record<string, string | undefined>;
  form?: Record<string, unknown>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/aggregate", operationId: "Aggregate" },
  { method: "POST", path: "/aggregate", operationId: "Aggregate2" },
  { method: "GET", path: "/predict", operationId: "TransformInput4" },
  { method: "POST", path: "/predict", operationId: "TransformInput3" },
  { method: "GET", path: "/route", operationId: "Route2" },
  { method: "POST", path: "/route", operationId: "Route" },
  { method: "GET", path: "/send-feedback", operationId: "SendFeedback2" },
  { method: "POST", path: "/send-feedback", operationId: "SendFeedback" },
  { method: "GET", path: "/transform-input", operationId: "TransformInput2" },
  { method: "POST", path: "/transform-input", operationId: "TransformInput" },
  { method: "GET", path: "/transform-output", operationId: "TransformOutput2" },
  { method: "POST", path: "/transform-output", operationId: "TransformOutput" },
];

const DEFAULT_BASE_URL = "http://localhost:8002";
const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string" && value.length > 0) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeForm(form: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value === undefined) continue;
    params.set(key, typeof value === "string" ? value : JSON.stringify(value));
  }
  return params.toString();
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class SeldonClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level typed request covering any (method, path) pair of the wrapper API. */
  async request<T>(spec: RequestSpec): Promise<T> {
    const url = buildUrl(this.baseUrl, spec.path, spec.query ?? {});
    const hasForm = spec.form !== undefined;
    const payload = hasForm ? encodeForm(spec.form ?? {}) : undefined;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (hasForm) {
        headers.set("Content-Type", FORM_CONTENT_TYPE);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const backoff = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await wait(backoff);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await wait(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Aggregate a list of messages (GET /aggregate). */
  aggregateGet(params: { body: SeldonMessageList }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "GET",
      path: "/aggregate",
      query: { body: JSON.stringify(params.body) },
    });
  }

  /** Aggregate a list of messages submitted as a form field (POST /aggregate). */
  aggregatePost(params: { json: SeldonMessageList }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "POST",
      path: "/aggregate",
      form: { json: params.json },
    });
  }

  /** Run a prediction (GET /predict). */
  predictGet(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "GET",
      path: "/predict",
      query: { json: JSON.stringify(params.json) },
    });
  }

  /** Run a prediction submitted as a form field (POST /predict). */
  predictPost(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "POST",
      path: "/predict",
      form: { json: params.json },
    });
  }

  /** Route a message through the graph (GET /route). */
  routeGet(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "GET",
      path: "/route",
      query: { json: JSON.stringify(params.json) },
    });
  }

  /** Route a message through the graph (POST /route). */
  routePost(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "POST",
      path: "/route",
      form: { json: params.json },
    });
  }

  /** Send feedback for a previous request (GET /send-feedback). */
  sendFeedbackGet(params: { json: Feedback }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "GET",
      path: "/send-feedback",
      query: { json: JSON.stringify(params.json) },
    });
  }

  /** Send feedback for a previous request (POST /send-feedback). */
  sendFeedbackPost(params: { json: Feedback }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "POST",
      path: "/send-feedback",
      form: { json: params.json },
    });
  }

  /** Apply the input transformer (GET /transform-input). */
  transformInputGet(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "GET",
      path: "/transform-input",
      query: { json: JSON.stringify(params.json) },
    });
  }

  /** Apply the input transformer (POST /transform-input). */
  transformInputPost(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "POST",
      path: "/transform-input",
      form: { json: params.json },
    });
  }

  /** Apply the output transformer (GET /transform-output). */
  transformOutputGet(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "GET",
      path: "/transform-output",
      query: { json: JSON.stringify(params.json) },
    });
  }

  /** Apply the output transformer (POST /transform-output). */
  transformOutputPost(params: { json: SeldonMessage }): Promise<SeldonMessage> {
    return this.request<SeldonMessage>({
      method: "POST",
      path: "/transform-output",
      form: { json: params.json },
    });
  }
}

export function createClient(options: ClientOptions = {}): SeldonClient {
  return new SeldonClient(options);
}
