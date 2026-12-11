/**
 * Hardened Greengrass V2 client.
 *
 * Extends {@link GreengrassV2Client} and replaces only the transport with one
 * that enforces the red-team invariants: origin lock, traversal refusal,
 * header-injection checks, payload budgets, prototype-pollution refusal,
 * single-flight token refresh and secret redaction of every error.
 */
import {
  GreengrassV2ApiError,
  GreengrassV2Client,
  type GreengrassV2ClientConfig,
  type JsonObject,
} from "./client";
import {
  createRefreshState,
  refreshTokenOnce,
  sanitizeErrorPayload,
  sanitizeHeaders,
  scrubSecrets,
  serializeBody,
  type RefreshState,
} from "./hardened";
import { appendQuery, type QueryValue } from "./url";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const RETRY_BASE_DELAY_MS = 50;
const RETRY_MAX_DELAY_MS = 2000;

/** Init values accepted by the hardened transport. */
export interface HardenedCallInit {
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, RETRY_MAX_DELAY_MS);
  }
  return RETRY_BASE_DELAY_MS * (attempt + 1);
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return scrubSecrets(text);
  }
}

/** Client whose transport refuses hostile input instead of forwarding it. */
export class SecureGreengrassV2Client extends GreengrassV2Client {
  private readonly refresh: RefreshState = createRefreshState();
  private readonly secureFetch: typeof globalThis.fetch;
  private readonly secureHeaders: Record<string, string>;
  private readonly secureTimeoutMs: number;
  private readonly secureMaxRetries: number;
  private readonly secureSignal: AbortSignal | undefined;

  constructor(config: GreengrassV2ClientConfig = {}) {
    super(config);
    this.secureFetch = config.fetch ?? globalThis.fetch;
    this.secureHeaders = { Accept: "application/json", ...sanitizeHeaders(config.headers) };
    this.secureTimeoutMs = config.timeoutMs ?? 15_000;
    this.secureMaxRetries = config.maxRetries ?? 2;
    this.secureSignal = config.signal;
  }

  /** Refreshes the access token at most once for concurrent callers. */
  refreshToken(produce: () => Promise<string>): Promise<string> {
    return refreshTokenOnce(this.refresh, produce);
  }

  /** The token produced by the last completed refresh, if any. */
  get accessToken(): string | null {
    return this.refresh.token;
  }

  /** Performs one hardened request against an endpoint path. */
  override async send(
    operationId: string,
    path: string,
    method: string,
    init: HardenedCallInit = {}
  ): Promise<JsonObject> {
    const extraHeaders = sanitizeHeaders(init.headers);
    const url = this.buildUrl(appendQuery(path, init.query ?? {}));
    const payload = serializeBody(init.body);
    const external = init.signal ?? this.secureSignal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.secureMaxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.secureTimeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.secureHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.secureFetch(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.secureMaxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new GreengrassV2ApiError(
          scrubSecrets(`HTTP ${response.status} for ${operationId}`),
          response.status,
          sanitizeErrorPayload(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GreengrassV2ApiError) {
          throw error;
        }
        if (attempt < this.secureMaxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error instanceof Error ? new Error(scrubSecrets(error.message)) : error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a hardened client with the given configuration. */
export function createSecureClient(config: GreengrassV2ClientConfig = {}): SecureGreengrassV2Client {
  return new SecureGreengrassV2Client(config);
}
