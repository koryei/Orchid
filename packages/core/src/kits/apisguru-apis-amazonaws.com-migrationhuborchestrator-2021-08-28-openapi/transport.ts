/**
 * AWS JSON transport for the AWS Migration Hub Orchestrator kit.
 *
 * Every operation is one `X-Amz-Target` selector plus a JSON body, so a single
 * generic request pipeline serves all of them: origin locking, header
 * validation, payload hardening, timeouts, abort forwarding, retry with
 * bounded backoff, redacted errors and safe response parsing.
 */
import {
  appendQuery,
  assertBoundedPayload,
  assertSafeHeader,
  assertSafeOrigin,
  parseJsonSafely,
  redactMessage,
  resolveSameOrigin,
  sanitizeJsonValue,
  type JsonObject,
} from "./guards";

export type { JsonObject };

/** Shape of one entry of an SDK endpoint manifest. */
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

/** Configuration of a Migration Hub Orchestrator client. */
export interface ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MigrationHubOrchestratorApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactMessage(message));
    this.name = "MigrationHubOrchestratorApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region of the service endpoint. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint of the documented region. */
export const DEFAULT_BASE_URL = `https://migrationhub-orchestrator.${DEFAULT_REGION}.amazonaws.com`;

/** Prefix of the `X-Amz-Target` selector header. */
export const SERVICE_TARGET_PREFIX = "MigrationHubOrchestrator";

const RETRYABLE_STATUS: ReadonlyArray<number> = [429, 500, 502, 503, 504];
const MAX_BACKOFF_MS = 2_000;

/** Validates and copies caller supplied headers. @throws Error on injection. */
export function safeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Bounded backoff honouring a numeric `Retry-After` header. */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, MAX_BACKOFF_MS)
    : 50 * (attempt + 1);
}

/**
 * Client for the AWS Migration Hub Orchestrator API.
 *
 * Transport concerns live in one place so each endpoint stays a thin wrapper
 * around {@link MigrationHubOrchestratorClient.invoke}.
 */
export class MigrationHubOrchestratorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const baseUrl = config.baseUrl ?? `https://migrationhub-orchestrator.${region}.amazonaws.com`;
    this.baseUrl = assertSafeOrigin(baseUrl).origin;
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...safeHeaders(config.headers),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Executes one operation: serializes the hardened body, sends it with the
   * `X-Amz-Target` selector and retries retryable failures with backoff.
   */
  async invoke<T>(
    operationId: string,
    method: string,
    path: string,
    options?: RequestOptions,
    body?: JsonObject
  ): Promise<T> {
    const url = this.buildUrl(path);
    let payload: string | undefined;
    if (body !== undefined) {
      assertBoundedPayload(body);
      payload = JSON.stringify(sanitizeJsonValue(body));
    }
    const extraHeaders = safeHeaders(options?.headers);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => {
        controller.abort();
      };
      if (external?.aborted === true) {
        controller.abort();
      }
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchImpl(url, init);
        const parsed = parseJsonSafely(await response.text());
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new MigrationHubOrchestratorApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof MigrationHubOrchestratorApiError) throw error;
        if (attempt >= this.maxRetries) {
          throw new Error(redactMessage(error instanceof Error ? error.message : String(error)));
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Appends query parameters to a path that may carry a fragment selector. */
export function withQuery<T extends object>(path: string, query: T): string {
  return appendQuery(path, query);
}

/** Creates a client with the given configuration. */
export function createOrchestratorClient(
  config: ClientConfig = {}
): MigrationHubOrchestratorClient {
  return new MigrationHubOrchestratorClient(config);
}
