/**
 * Transport layer of the Health ID SDK: one generic request function, retry
 * and backoff, single-flight token refresh and the typed method surface.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { ROUTES } from "./endpoints";
import { safeHeaderValue, safeJsonBody, safeQueryValue, safeUrl } from "./guard";
import type {
  AuthInitRequest,
  CallOptions,
  ClientOptions,
  DistrictDTO,
  FetchLike,
  QueryValue,
  StatesDTO,
  TxnResponse,
  UserDTO,
} from "./types";

const DEFAULT_BASE_URL = "https://healthidsbx.ndhm.gov.in/api";
const RETRYABLE = [429, 502, 503, 504];
const REDACTED = "[redacted]";
const MIN_SECRET_LENGTH = 4;

/** Error thrown for non-2xx responses. */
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

/** Client options extended with the retry/token controls used by chaos suites. */
export interface RetryOptions extends ClientOptions {
  /** Upper bound in milliseconds applied to a `Retry-After` delay (default 2000). */
  maxDelayMs?: number;
  /** Token source refreshed single-flight and cached between requests. */
  getToken?: () => Promise<string>;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return text;
  }
}

/** Strip every known secret from an error message before it can be surfaced. */
function sanitizeError(error: unknown, secrets: readonly string[]): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  let message = error.message;
  for (const secret of secrets) {
    if (secret.length >= MIN_SECRET_LENGTH && message.includes(secret)) {
      message = message.split(secret).join(REDACTED);
    }
  }
  if (message === error.message) {
    return error;
  }
  const sanitized = new Error(message);
  sanitized.name = error.name;
  return sanitized;
}

/**
 * Delay requested by a `Retry-After` header, in milliseconds.
 *
 * Accepts both forms allowed by RFC 9110: delta-seconds (`"2"`) and an
 * HTTP-date (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Unparseable values yield 0 so
 * the caller falls back to exponential backoff.
 */
export function retryAfterMs(value: string | null): number {
  if (!value) {
    return 0;
  }
  const trimmed = value.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const when = Date.parse(trimmed);
  return Number.isNaN(when) ? 0 : Math.max(0, when - Date.now());
}

/**
 * Typed client for the Health ID Service.
 *
 * @example
 * const client = new HealthIdClient();
 * const states = await client.getStates();
 */
export class HealthIdClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly getToken: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private tokenValue: string | null = null;
  private tokenPending: Promise<string> | null = null;

  constructor(options: RetryOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.getToken = options.getToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = safeUrl(this.baseUrl, path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Single-flight token lookup: concurrent callers share one refresh. */
  private async authToken(): Promise<string | null> {
    const source = this.getToken;
    if (!source) {
      return null;
    }
    if (this.tokenValue !== null) {
      return this.tokenValue;
    }
    let pending = this.tokenPending;
    if (pending === null) {
      pending = source().then(
        (value) => {
          this.tokenValue = value;
          this.tokenPending = null;
          return value;
        },
        (error: unknown) => {
          this.tokenPending = null;
          throw error;
        }
      );
      this.tokenPending = pending;
    }
    return pending;
  }

  /** Shared HTTP dispatcher: headers, timeout, retry/backoff and error mapping. */
  async request<T>(
    method: string,
    path: string,
    options: CallOptions = {},
    query?: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted === true) {
        controller.abort();
      } else {
        options.signal?.addEventListener("abort", forwardAbort, { once: true });
      }
      let usedToken: string | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, safeHeaderValue(key, value));
        }
        headers.set("Accept", "*/*");
        headers.set("Accept-Language", safeHeaderValue("Accept-Language", options.acceptLanguage ?? "en-US"));
        usedToken = options.token ?? (await this.authToken());
        if (usedToken !== null) {
          headers.set("X-Token", safeHeaderValue("X-Token", usedToken));
        }
        if (options.healthId !== undefined) {
          headers.set("Health-ID", safeHeaderValue("Health-ID", options.healthId));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = safeJsonBody(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.getToken !== undefined && attempt < this.maxRetries) {
          if (this.tokenValue === usedToken) {
            this.tokenValue = null;
          }
          await wait(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const requested = retryAfterMs(response.headers.get("Retry-After"));
          await wait(requested > 0 ? Math.min(requested, this.maxDelayMs) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true || attempt >= this.maxRetries) {
          throw sanitizeError(error, usedToken === null ? [] : [usedToken]);
        }
        await wait(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Typed surface of the generated endpoint methods (declarations are erased). */
export interface HealthIdClient {
  accountAadhaarGenerateOtp(a?: unknown, o?: CallOptions): Promise<TxnResponse>;
  getStates(o?: CallOptions): Promise<StatesDTO[]>;
  getDistricts(stateCode: string, o?: CallOptions): Promise<DistrictDTO[]>;
  deleteAccount(o?: CallOptions): Promise<undefined>;
  getAccount(o?: CallOptions): Promise<UserDTO>;
  getCert(o?: CallOptions): Promise<string>;
  initiateAuth(b: AuthInitRequest, o?: CallOptions): Promise<TxnResponse>;
}

type Method = (this: HealthIdClient, a?: unknown, o?: CallOptions) => Promise<unknown>;

const PROTOTYPE = HealthIdClient.prototype as unknown as Record<string, Method>;

for (const route of ROUTES) {
  PROTOTYPE[route.name] = function (this: HealthIdClient, a?: unknown, o?: CallOptions): Promise<unknown> {
    if (route.args === "body") {
      return this.request(route.method, route.path, o ?? {}, undefined, a);
    }
    if (route.args === "query") {
      return this.request(route.method, route.path, o ?? {}, { stateCode: a as string });
    }
    return this.request(route.method, route.path, (a as CallOptions | undefined) ?? {});
  };
}

/** Convenience factory mirroring `new HealthIdClient(options)`. */
export function createClient(options: RetryOptions = {}): HealthIdClient {
  return new HealthIdClient(options);
}
