/**
 * Hardened transport for AWS Network Manager.
 *
 * {@link HardenedNetworkManagerClient} keeps the full operation surface of
 * {@link NetworkManagerClient} but funnels every request through hostile-input
 * guards: the request origin is pinned, path and query values are screened for
 * traversal and encoded separators, header names and values are screened for
 * CRLF injection, JSON payloads are rebuilt without prototype-polluting keys
 * and bounded in depth and size, response bodies are size-capped, and error
 * messages are scrubbed of credential material.
 */
import {
  DEFAULT_REGION,
  NetworkManagerApiError,
  NetworkManagerClient,
  type NetworkManagerClientConfig,
  type OperationRequest,
  type OperationResult,
  type RequestOptions,
} from "./client";
import { appendQuery, fillPath, resolveSameOrigin } from "./http";
import {
  InvalidInputError,
  PayloadLimitError,
  redactSecrets,
  safeHeaders,
  sanitizeJson,
} from "./security";

/** HTTP methods the SDK is allowed to dispatch. */
const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** Default cap on a response body, in bytes. */
export const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function clamp(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(Math.max(Math.trunc(value), min), max);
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
    for (const key of ["__type", "code", "Code"]) {
      const raw = record[key];
      if (typeof raw === "string" && raw.length > 0) {
        const at = raw.indexOf("#");
        return at < 0 ? raw : raw.slice(at + 1);
      }
    }
  }
  return undefined;
}

/** Reads at most `maxBytes` of a response body, cancelling the stream beyond that. */
async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (response.body === null) {
    return "";
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const next = await reader.read();
    if (next.done === true) {
      break;
    }
    const chunk = next.value;
    if (chunk === undefined) {
      continue;
    }
    total += chunk.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new PayloadLimitError(`Response body exceeds the maximum of ${maxBytes} bytes`);
    }
    chunks.push(chunk);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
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

function redactBody(body: unknown): unknown {
  if (typeof body === "string") {
    return redactSecrets(body);
  }
  if (Array.isArray(body)) {
    return body.map(redactBody);
  }
  if (body !== null && typeof body === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      out[key] = redactBody(value);
    }
    return out;
  }
  return body;
}

/**
 * Network Manager client with every hostile-input guard enabled.
 *
 * Behaviour is identical to {@link NetworkManagerClient} for well-formed
 * requests; malformed or hostile input is rejected before it reaches `fetch`.
 */
export class HardenedNetworkManagerClient extends NetworkManagerClient {
  private readonly secureBase: string;
  private readonly secureOrigin: string;
  private readonly secureHeaders: Record<string, string>;
  private readonly secureFetch: typeof globalThis.fetch;
  private readonly secureTimeoutMs: number;
  private readonly secureMaxRetries: number;
  private readonly secureMaxResponseBytes: number;
  private readonly secureSignal: AbortSignal | undefined;

  constructor(config: NetworkManagerClientConfig & { maxResponseBytes?: number } = {}) {
    super(config);
    const region = config.region ?? DEFAULT_REGION;
    const base = (config.baseUrl ?? `https://networkmanager.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    const parsed = new URL(base);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new InvalidInputError(`Unsupported base URL protocol "${parsed.protocol}"`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new InvalidInputError("Base URL must not embed credentials");
    }
    this.secureBase = base;
    this.secureOrigin = parsed.origin;
    this.secureHeaders = safeHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    });
    this.secureFetch = config.fetch ?? globalThis.fetch;
    this.secureTimeoutMs = clamp(config.timeoutMs, 30_000, 1, 600_000);
    this.secureMaxRetries = clamp(config.maxRetries, 2, 0, 10);
    this.secureMaxResponseBytes = clamp(
      config.maxResponseBytes,
      DEFAULT_MAX_RESPONSE_BYTES,
      1,
      64 * 1024 * 1024
    );
    this.secureSignal = config.signal;
  }

  /** Origin every request is pinned to. */
  get lockedOrigin(): string {
    return this.secureOrigin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  override buildUrl(path: string): string {
    return resolveSameOrigin(this.secureBase, path);
  }

  /** Performs one OpenAPI operation against the configured endpoint. */
  override async request(
    method: string,
    pathTemplate: string,
    input: OperationRequest = {},
    options?: RequestOptions
  ): Promise<OperationResult> {
    const verb = method.toUpperCase();
    if (!ALLOWED_METHODS.has(verb)) {
      throw new InvalidInputError(`Unsupported HTTP method "${method.slice(0, 32)}"`);
    }
    const path = appendQuery(fillPath(pathTemplate, input.path), input.query);
    const url = this.buildUrl(path);
    let payload: string | undefined;
    if (input.body !== undefined) {
      payload = JSON.stringify(sanitizeJson(input.body));
    }
    const headers = new Headers(this.secureHeaders);
    for (const [key, value] of Object.entries(safeHeaders(options?.headers ?? {}))) {
      headers.set(key, value);
    }
    const external = options?.signal ?? this.secureSignal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.secureMaxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.secureTimeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.secureFetch(url, init);
        const parsed = parseBody(await readBoundedText(response, this.secureMaxResponseBytes));
        if (response.ok) {
          return parsed as OperationResult;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.secureMaxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new NetworkManagerApiError(
          redactSecrets(`HTTP ${response.status} for ${verb} ${pathTemplate}`),
          response.status,
          redactBody(parsed),
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (
          error instanceof NetworkManagerApiError ||
          error instanceof PayloadLimitError ||
          error instanceof InvalidInputError ||
          external?.aborted === true
        ) {
          throw error;
        }
        if (attempt < this.secureMaxRetries) {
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
}

/** Creates a hardened client with the given configuration. */
export function createSecureClient(
  config: NetworkManagerClientConfig & { maxResponseBytes?: number } = {}
): HardenedNetworkManagerClient {
  return new HardenedNetworkManagerClient(config);
}
