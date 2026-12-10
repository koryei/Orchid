/**
 * Zero-dependency TypeScript SDK for Amazon SageMaker Runtime (2017-05-13).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Both
 * operations are AWS JSON style `POST` calls whose parameters travel in the
 * path and in `X-Amzn-SageMaker-*` headers.
 */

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SageMakerRuntimeClient}. */
export interface SageMakerRuntimeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SageMakerRuntimeApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "SageMakerRuntimeApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Default AWS region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default regional endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://runtime.sagemaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Opaque inference payload, at most 6 MiB. */
export type BodyBlob = string;

/** Name of a deployed endpoint, at most 63 characters. */
export type EndpointName = string;

/** Identifier for an inference request, at most 64 characters. */
export type InferenceId = string;

/** Amazon S3 URI where the asynchronous payload is stored. */
export type InputLocationHeader = string;

/** Request body of `InvokeEndpoint`. */
export interface InvokeEndpointRequest {
  EndpointName: EndpointName;
  Body: BodyBlob;
  ContentType?: string;
  Accept?: string;
  CustomAttributes?: string;
  TargetModel?: string;
  TargetVariant?: string;
  TargetContainerHostname?: string;
  InferenceId?: string;
  EnableExplanations?: string;
}

/** Response of `InvokeEndpoint`. */
export interface InvokeEndpointResponse {
  Body?: BodyBlob;
}

/** Request of `InvokeEndpointAsync`; every field maps to a header. */
export interface InvokeEndpointAsyncRequest {
  EndpointName: EndpointName;
  InputLocation: InputLocationHeader;
  ContentType?: string;
  Accept?: string;
  CustomAttributes?: string;
  InferenceId?: InferenceId;
  RequestTTLSeconds?: number;
  InvocationTimeoutSeconds?: number;
}

/** Response of `InvokeEndpointAsync`. */
export interface InvokeEndpointAsyncResponse {
  InferenceId?: InferenceId;
}

interface CallOptions {
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/endpoints/{EndpointName}/invocations", operationId: "InvokeEndpoint" },
  {
    method: "POST",
    path: "/endpoints/{EndpointName}/async-invocations#X-Amzn-SageMaker-InputLocation",
    operationId: "InvokeEndpointAsync",
  },
];

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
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

function errorCode(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}

/**
 * Validates and percent-encodes one path parameter, refusing traversal tricks.
 *
 * @throws Error when the value is empty, over-long or unsafe.
 */
export function encodePathParam(value: string, name: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > 63 || /[/\\]/.test(raw) || raw.includes("..")) {
    throw new Error(`Unsafe or missing path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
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

/** Strips the documentation-only fragment some AWS paths carry. */
export function stripFragment(path: string): string {
  const hash = path.indexOf("#");
  return hash < 0 ? path : path.slice(0, hash);
}

function headerMap(entries: Record<string, string | number | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined) {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Client for Amazon SageMaker Runtime.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each operation stays a thin typed wrapper.
 */
export class SageMakerRuntimeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SageMakerRuntimeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://runtime.sagemaker.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, stripFragment(path));
  }

  private async request<T>(
    operationId: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external?.aborted === true) {
        controller.abort();
      }
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SageMakerRuntimeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SageMakerRuntimeApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Invokes a deployed endpoint synchronously and returns the model output. */
  invokeEndpoint(
    input: InvokeEndpointRequest,
    options?: RequestOptions
  ): Promise<InvokeEndpointResponse> {
    const path = `/endpoints/${encodePathParam(input.EndpointName, "EndpointName")}/invocations`;
    const headers = headerMap({
      "Content-Type": input.ContentType,
      Accept: input.Accept,
      "X-Amzn-SageMaker-Custom-Attributes": input.CustomAttributes,
      "X-Amzn-SageMaker-Target-Model": input.TargetModel,
      "X-Amzn-SageMaker-Target-Variant": input.TargetVariant,
      "X-Amzn-SageMaker-Target-Container-Hostname": input.TargetContainerHostname,
      "X-Amzn-SageMaker-Inference-Id": input.InferenceId,
      "X-Amzn-SageMaker-Enable-Explanations": input.EnableExplanations,
    });
    return this.request<InvokeEndpointResponse>("InvokeEndpoint", path, {
      body: { Body: input.Body },
      headers: { ...headers, ...options?.headers },
      signal: options?.signal,
    });
  }

  /** Invokes a deployed endpoint asynchronously; the payload lives in S3. */
  invokeEndpointAsync(
    input: InvokeEndpointAsyncRequest,
    options?: RequestOptions
  ): Promise<InvokeEndpointAsyncResponse> {
    const path = `/endpoints/${encodePathParam(
      input.EndpointName,
      "EndpointName"
    )}/async-invocations`;
    const headers = headerMap({
      "X-Amzn-SageMaker-InputLocation": input.InputLocation,
      "X-Amzn-SageMaker-Content-Type": input.ContentType,
      "X-Amzn-SageMaker-Accept": input.Accept,
      "X-Amzn-SageMaker-Custom-Attributes": input.CustomAttributes,
      "X-Amzn-SageMaker-Inference-Id": input.InferenceId,
      "X-Amzn-SageMaker-RequestTTLSeconds": input.RequestTTLSeconds,
      "X-Amzn-SageMaker-InvocationTimeoutSeconds": input.InvocationTimeoutSeconds,
    });
    return this.request<InvokeEndpointAsyncResponse>("InvokeEndpointAsync", path, {
      headers: { ...headers, ...options?.headers },
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: SageMakerRuntimeClientConfig = {}
): SageMakerRuntimeClient {
  return new SageMakerRuntimeClient(config);
}
