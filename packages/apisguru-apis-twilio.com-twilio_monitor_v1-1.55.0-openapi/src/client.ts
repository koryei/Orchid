/**
 * Zero-dependency TypeScript SDK for the Twilio Monitor API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `TextEncoder`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-twilio.com-twilio_monitor_v1-1.55.0-openapi.json`.
 */
import type {
  AlertInstance,
  Event,
  ListAlertParams,
  ListAlertResponse,
  ListEventParams,
  ListEventResponse,
} from "./types";

export type {
  Alert,
  AlertInstance,
  Event,
  HttpMethod,
  ListAlertParams,
  ListAlertResponse,
  ListEventParams,
  ListEventResponse,
  ListMeta,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Credentials accepted by the Twilio REST API. */
export interface TwilioCredentials {
  /** The Account SID used as the HTTP Basic username. */
  accountSid: string;
  /** The Auth Token used as the HTTP Basic password. */
  authToken: string;
}

/** Configuration for {@link MonitorClient}. */
export interface MonitorClientOptions extends Partial<TwilioCredentials> {
  /** API root, defaults to `https://monitor.twilio.com`. */
  baseUrl?: string;
  /** Async credentials supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<Partial<TwilioCredentials> | undefined>
    | Partial<TwilioCredentials>
    | undefined;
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
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class MonitorApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MonitorApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://monitor.twilio.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeBasic(credentials: TwilioCredentials): string {
  const pair = `${credentials.accountSid}:${credentials.authToken}`;
  const bytes = new TextEncoder().encode(pair);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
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
    return encodePathValue(String(value));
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

function isRetryable(err: unknown): boolean {
  if (err instanceof MonitorApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Twilio Monitor API v1. */
export class MonitorClient {
  readonly baseUrl: string;
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly getCredentials?: MonitorClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: MonitorClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async credentials(): Promise<Partial<TwilioCredentials> | undefined> {
    const dynamic = this.getCredentials ? await this.getCredentials() : undefined;
    const accountSid = dynamic?.accountSid ?? this.accountSid;
    const authToken = dynamic?.authToken ?? this.authToken;
    if (!accountSid || !authToken) {
      return undefined;
    }
    return { accountSid, authToken };
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof MonitorApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const creds = await this.credentials();
    if (creds?.accountSid && creds.authToken) {
      headers.set("Authorization", encodeBasic({ accountSid: creds.accountSid, authToken: creds.authToken }));
    }
    headers.set("Accept", "application/json");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new MonitorApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `GET /v1/Alerts` - Lists debugger alerts for the account.
   */
  listAlerts(params: ListAlertParams = {}): Promise<ListAlertResponse> {
    return this.request<ListAlertResponse>("GET", "/v1/Alerts", {
      query: {
        LogLevel: params.LogLevel,
        StartDate: params.StartDate,
        EndDate: params.EndDate,
        PageSize: params.PageSize,
        Page: params.Page,
        PageToken: params.PageToken,
      },
    });
  }

  /**
   * `GET /v1/Alerts/{Sid}` - Fetches a single debugger alert by SID.
   */
  fetchAlert(sid: string): Promise<AlertInstance> {
    return this.request<AlertInstance>("GET", "/v1/Alerts/{Sid}", { pathParams: { Sid: sid } });
  }

  /**
   * `GET /v1/Events` - Lists debugger events, sorted by event date.
   */
  listEvents(params: ListEventParams = {}): Promise<ListEventResponse> {
    return this.request<ListEventResponse>("GET", "/v1/Events", {
      query: {
        ActorSid: params.ActorSid,
        EventType: params.EventType,
        ResourceSid: params.ResourceSid,
        SourceIpAddress: params.SourceIpAddress,
        StartDate: params.StartDate,
        EndDate: params.EndDate,
        PageSize: params.PageSize,
        Page: params.Page,
        PageToken: params.PageToken,
      },
    });
  }

  /**
   * `GET /v1/Events/{Sid}` - Fetches a single debugger event by SID.
   */
  fetchEvent(sid: string): Promise<Event> {
    return this.request<Event>("GET", "/v1/Events/{Sid}", { pathParams: { Sid: sid } });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Alerts", operationId: "ListAlert" },
  { method: "GET", path: "/v1/Alerts/{Sid}", operationId: "FetchAlert" },
  { method: "GET", path: "/v1/Events", operationId: "ListEvent" },
  { method: "GET", path: "/v1/Events/{Sid}", operationId: "FetchEvent" },
];
