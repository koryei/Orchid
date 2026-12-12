/**
 * Transport for the AWS JSON 1.1 protocol: one generic request function with
 * timeout, abort, retry with backoff and single-flight credential refresh.
 */
import { redactSecrets, sanitizePayload, assertSafeHeader } from "./guard";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Supplies the credential sent as `Authorization` for a request. */
export type TokenProvider = () => Promise<string>;

/** Error thrown for every non-2xx response. */
export class DirectConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string, secrets: string[] = []) {
    super(redactSecrets(message, secrets));
    this.name = "DirectConnectApiError";
    this.status = status;
    this.body = redactBody(body, secrets);
    this.code = code;
  }
}

/** Everything the transport needs to talk to the service. */
export interface TransportConfig {
  readonly baseUrl: string;
  readonly defaultHeaders: Record<string, string>;
  readonly fetchImpl: typeof globalThis.fetch;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly signal: AbortSignal | undefined;
  readonly tokens: TokenRefresher | null;
  /** Prefix of the `X-Amz-Target` header value, such as `OvertureService.`. */
  readonly targetPrefix: string;
  /** Prefix of the operation path, such as `/#X-Amz-Target=OvertureService.`. */
  readonly pathPrefix: string;
}

/** Redacts secrets from every string leaf of a parsed error body. */
export function redactBody(body: unknown, secrets: string[]): unknown {
  if (typeof body === "string") {
    return redactSecrets(body, secrets);
  }
  if (Array.isArray(body)) {
    return body.map((item) => redactBody(item, secrets));
  }
  if (body !== null && typeof body === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(body)) {
      out[key] = redactBody(value, secrets);
    }
    return out;
  }
  return body;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_BACKOFF_MS = 2_000;
const BASE_DELAY_MS = 50;
const BACKOFF_ABORTED = "Request aborted during retry backoff";

/** Parses a response body, falling back to the raw text for non-JSON payloads. */
export function parseBody(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Extracts the AWS error code from a `__type` field such as `ns#Code`. */
export function errorCode(body: unknown): string | undefined {
  const raw = (body as Record<string, unknown> | null | undefined)?.["__type"];
  return typeof raw === "string" ? raw.slice(raw.indexOf("#") + 1) : undefined;
}

/**
 * Collects the credential values that must never appear in an error message.
 *
 * Only the trailing token of a `Bearer`-style credential is kept: the scheme
 * prefix is public, the secret is not.
 */
export function secretsOf(authorization: string | null | undefined): string[] {
  if (!authorization) {
    return [];
  }
  const space = authorization.lastIndexOf(" ");
  return space < 0 ? [authorization] : [authorization.slice(space + 1), authorization];
}

/** Abortable sleep used between retries so a cancelled request stops at once. */
export function sleepOrAbort(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error(BACKOFF_ABORTED));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error(BACKOFF_ABORTED));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Delay before the next attempt: `Retry-After` delay-seconds when the header
 * carries a valid value, exponential backoff otherwise.
 */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const header = retryAfter?.trim() ?? "";
  if (/^\d+(?:\.\d+)?$/.test(header)) {
    return Math.min(Number(header) * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

/**
 * Single-flight wrapper around a {@link TokenProvider}.
 *
 * Concurrent callers share one in-flight refresh; a rejected refresh clears the
 * slot so the next caller retries cleanly, and the last token is remembered
 * only so errors can be redacted.
 */
export class TokenRefresher {
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;
  private started = 0;
  private last: string | null = null;

  constructor(private readonly provider: TokenProvider) {}

  /** Number of refreshes actually started so far. */
  get refreshes(): number {
    return this.started;
  }

  /** The most recent credential, kept only for redaction. */
  get latest(): string | null {
    return this.last;
  }

  /** Returns the cached token or awaits the single in-flight refresh. */
  get(): Promise<string> {
    if (this.cached !== null) {
      return Promise.resolve(this.cached);
    }
    if (this.inflight === null) {
      this.started += 1;
      this.inflight = this.provider()
        .then((token) => {
          this.cached = token;
          this.last = token;
          return token;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }

  /** Drops the cached token so the next caller refreshes again. */
  invalidate(): void {
    this.cached = null;
  }
}

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(pathPrefix: string, operationId: string): string {
  return pathPrefix + operationId;
}

/**
 * Sends one operation request and returns its parsed payload.
 *
 * Retries throttling and transient server failures, honours `Retry-After`,
 * aborts promptly on a caller signal, and redacts the credential from errors.
 */
export async function requestOperation<T>(
  transport: TransportConfig,
  operationId: string,
  body: JsonObject | undefined,
  options?: RequestOptions
): Promise<T> {
  const url = resolveSameOrigin(
    transport.baseUrl,
    operationPath(transport.pathPrefix, operationId)
  );
  const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
  const external = options?.signal ?? transport.signal;
  for (const [name, value] of Object.entries(options?.headers ?? {})) {
    assertSafeHeader(name, value);
  }

  for (let attempt = 0; ; attempt += 1) {
    if (external?.aborted) {
      throw new Error(`Request for ${operationId} aborted`);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), transport.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    try {
      const headers: Record<string, string> = {
        ...transport.defaultHeaders,
        "X-Amz-Target": transport.targetPrefix + operationId,
      };
      if (transport.tokens !== null) {
        headers.Authorization = await transport.tokens.get();
      }
      Object.assign(headers, options?.headers);
      const response = await transport.fetchImpl(url, {
        method: "POST",
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      if (response.ok && (response.status === 204 || text.trim() === "")) {
        return {} as T;
      }
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      if (response.status === 401 && transport.tokens !== null) {
        transport.tokens.invalidate();
      }
      if (
        RETRYABLE_STATUS.has(response.status) &&
        attempt < transport.maxRetries &&
        !external?.aborted
      ) {
        await sleepOrAbort(backoffMs(attempt, response.headers.get("Retry-After")), external);
        continue;
      }
      throw new DirectConnectApiError(
        `HTTP ${response.status} for ${operationId}`,
        response.status,
        parsed,
        errorCode(parsed),
        secretsOf(headers.Authorization)
      );
    } catch (error) {
      if (error instanceof DirectConnectApiError || external?.aborted) {
        throw error;
      }
      if (attempt >= transport.maxRetries) {
        throw error;
      }
      await sleepOrAbort(backoffMs(attempt, null), external);
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }
}
