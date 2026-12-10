/**
 * Zero-dependency TypeScript SDK for the Google Cloud Text-to-Speech API v1beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-texttospeech-v1beta1-openapi.json`.
 */
import type {
  GoogleStandardQueryParams,
  ListOperationsResponse,
  ListVoicesResponse,
  Operation,
  SynthesizeLongAudioRequest,
  SynthesizeSpeechRequest,
  SynthesizeSpeechResponse,
} from "./types";

/** Query parameters accepted by every call: standard Google params plus free-form extras. */
export type QueryParams = GoogleStandardQueryParams & Record<string, string | number | boolean | undefined>;

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link TextToSpeechClient}. */
export interface TextToSpeechClientOptions {
  /** API root, defaults to `https://texttospeech.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link TextToSpeechClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class TextToSpeechApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TextToSpeechApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://texttospeech.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name such as `projects/p/locations/l/operations/o`.
 * Each `/`-separated segment is percent-encoded individually; empty, `.` and
 * `..` segments are rejected so a caller cannot escape the intended resource.
 */
export function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourceName(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Text-to-Speech API v1beta1. */
export class TextToSpeechClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: TextToSpeechClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const retryable = err instanceof TextToSpeechApiError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
          throw err;
        }
        const delay =
          err instanceof TextToSpeechApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new TextToSpeechApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `POST /v1beta1/text:synthesize` - Synthesizes speech synchronously. */
  synthesizeSpeech(body: SynthesizeSpeechRequest, query?: QueryParams): Promise<SynthesizeSpeechResponse> {
    return this.request<SynthesizeSpeechResponse>("POST", "/v1beta1/text:synthesize", { body, query });
  }

  /** `GET /v1beta1/voices` - Returns the list of voices supported for synthesis. */
  listVoices(query?: QueryParams): Promise<ListVoicesResponse> {
    return this.request<ListVoicesResponse>("GET", "/v1beta1/voices", { query });
  }

  /** `GET /v1beta1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, query?: QueryParams): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1beta1/{name}/operations` - Lists operations matching a filter. */
  listOperations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } & QueryParams = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1beta1/{name}/operations", {
      pathParams: { name },
      query: params,
    });
  }

  /** `POST /v1beta1/{parent}:synthesizeLongAudio` - Synthesizes long-form text asynchronously. */
  synthesizeLongAudio(parent: string, body: SynthesizeLongAudioRequest, query?: QueryParams): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}:synthesizeLongAudio", {
      pathParams: { parent },
      body,
      query,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1beta1/voices", operationId: "texttospeech.voices.list" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "texttospeech.projects.locations.operations.get" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "texttospeech.projects.locations.operations.list" },
  {
    method: "POST",
    path: "/v1beta1/{parent}:synthesizeLongAudio",
    operationId: "texttospeech.projects.locations.synthesizeLongAudio",
  },
  { method: "POST", path: "/v1beta1/text:synthesize", operationId: "texttospeech.text.synthesize" },
];
