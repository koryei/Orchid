/**
 * Zero-dependency TypeScript SDK for the Twilio Proxy API (v1, 1.55.0).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every endpoint lives as one compact row in {@link ROUTES}
 * and the whole request surface is derived from that table, which keeps the
 * minified bundle small.
 */
import type { ProxyClientConfig, RequestOptions } from "./types";
import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafePathValue,
  assertSafePayload,
  assertSafeText,
  redactError,
  redactSecrets,
  MAX_TEXT_LENGTH,
} from "./security";

export * from "./types";
export * from "./security";

export const DEFAULT_BASE_URL = "https://proxy.twilio.com";

const RETRYABLE = [429, 502, 503, 504];
const UNSAFE_KEY = /^(?:__proto__|constructor|prototype)$/;

/**
 * One row per OpenAPI operation: `"METHOD /path operationId"`.
 *
 * The path keeps its `{Param}` placeholders; parameter names are read back out
 * of it wherever a typed argument list is needed.
 */
export const ROUTES: readonly string[] = [
  "GET /v1/Services ListService",
  "POST /v1/Services CreateService",
  "GET /v1/Services/{ServiceSid}/PhoneNumbers ListPhoneNumber",
  "POST /v1/Services/{ServiceSid}/PhoneNumbers CreatePhoneNumber",
  "DELETE /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} DeletePhoneNumber",
  "GET /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} FetchPhoneNumber",
  "POST /v1/Services/{ServiceSid}/PhoneNumbers/{Sid} UpdatePhoneNumber",
  "GET /v1/Services/{ServiceSid}/Sessions ListSession",
  "POST /v1/Services/{ServiceSid}/Sessions CreateSession",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions ListInteraction",
  "DELETE /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid} DeleteInteraction",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Interactions/{Sid} FetchInteraction",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants ListParticipant",
  "POST /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants CreateParticipant",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions ListMessageInteraction",
  "POST /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions CreateMessageInteraction",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{ParticipantSid}/MessageInteractions/{Sid} FetchMessageInteraction",
  "DELETE /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid} DeleteParticipant",
  "GET /v1/Services/{ServiceSid}/Sessions/{SessionSid}/Participants/{Sid} FetchParticipant",
  "DELETE /v1/Services/{ServiceSid}/Sessions/{Sid} DeleteSession",
  "GET /v1/Services/{ServiceSid}/Sessions/{Sid} FetchSession",
  "POST /v1/Services/{ServiceSid}/Sessions/{Sid} UpdateSession",
  "GET /v1/Services/{ServiceSid}/ShortCodes ListShortCode",
  "POST /v1/Services/{ServiceSid}/ShortCodes CreateShortCode",
  "DELETE /v1/Services/{ServiceSid}/ShortCodes/{Sid} DeleteShortCode",
  "GET /v1/Services/{ServiceSid}/ShortCodes/{Sid} FetchShortCode",
  "POST /v1/Services/{ServiceSid}/ShortCodes/{Sid} UpdateShortCode",
  "DELETE /v1/Services/{Sid} DeleteService",
  "GET /v1/Services/{Sid} FetchService",
  "POST /v1/Services/{Sid} UpdateService",
];

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (method, path) pair exposed by this SDK: 100% of the OpenAPI spec. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method, path, operationId] = row.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

export type SdkEndpoint = EndpointSpec;

/** Error thrown for every non-2xx response. */
export class ProxyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ProxyApiError";
    this.status = status;
    this.body = body;
  }
}

type QueryValue = string | number | boolean | undefined | null;
type QueryParams = Record<string, QueryValue>;

/** Arguments of one call: path values, query values, form fields, transport. */
export interface CallParams {
  path?: Record<string, string>;
  query?: QueryParams;
  form?: Record<string, unknown>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const PAGE_KEYS: Record<string, string> = { pageSize: "PageSize", page: "Page", pageToken: "PageToken" };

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

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * 2 ** attempt;
}

/** Replaces `{Name}` placeholders with validated, URL-encoded values. */
export function fillPath(template: string, values: Record<string, string> | undefined): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = values === undefined ? undefined : values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathValue(name, value));
  });
  return assertSafePath(filled);
}

/** Validates a custom header map before it can reach the transport. */
export function assertSafeHeaders(headers: Record<string, string> | undefined): void {
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeaderName(name);
    assertSafeHeaderValue(name, String(value));
  }
}

/** Validates every own key of an argument object (query, form or transport). */
export function assertSafeKeys(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEY.test(key)) {
      throw new Error(`Refusing prototype-polluting key: ${key}`);
    }
  }
}

function encodeEntries(params: Record<string, unknown> | undefined): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, typeof item === "string" ? item : JSON.stringify(item));
      }
    } else {
      search.append(key, typeof value === "string" ? value : JSON.stringify(value));
    }
  }
  return search;
}

function toQueryString(params: QueryParams | undefined): string {
  if (params === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    search.append(key, assertSafeText(`Query ${key}`, String(value), MAX_TEXT_LENGTH));
  }
  const encoded = search.toString();
  return encoded.length === 0 ? "" : `?${encoded}`;
}

function redactBody(body: unknown, secrets: readonly string[]): unknown {
  if (secrets.length === 0) {
    return body;
  }
  if (typeof body === "string") {
    return redactSecrets(body, secrets);
  }
  if (body !== null && typeof body === "object") {
    try {
      return JSON.parse(redactSecrets(JSON.stringify(body), secrets)) as unknown;
    } catch {
      return undefined;
    }
  }
  return body;
}

/**
 * Client for the Twilio Proxy API v1.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff,
 * single-flight credential refresh, error redaction) live in
 * {@link ProxyClient.request}; endpoint calls only map arguments.
 */
export class ProxyClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private accountSid: string | undefined;
  private authToken: string | undefined;
  private readonly refreshHook: ProxyClientConfig["refreshCredentials"];
  private refreshInFlight: Promise<void> | null = null;
  private readonly compiled = new Map<string, (...args: unknown[]) => Promise<unknown>>();

  constructor(config: ProxyClientConfig = {}) {
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    assertSafeHeaders(config.headers);
    this.headers = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.accountSid = config.accountSid;
    this.authToken = config.authToken;
    this.refreshHook = config.refreshCredentials;
    if (this.accountSid !== undefined) {
      assertSafeText("Account SID", this.accountSid, 256);
    }
    if (this.authToken !== undefined) {
      assertSafeText("Auth token", this.authToken, 4096);
    }
  }

  /** Secrets that must never appear in an error message or a logged body. */
  private secrets(): string[] {
    const out: string[] = [];
    if (this.authToken !== undefined && this.authToken.length > 0) {
      out.push(this.authToken);
      if (this.accountSid !== undefined) {
        try {
          out.push(btoa(`${this.accountSid}:${this.authToken}`));
        } catch {
          // Non-latin1 credentials cannot be base64 encoded; the raw token is
          // already covered above.
        }
      }
    }
    return out;
  }

  /**
   * Refreshes credentials at most once at a time: concurrent callers share the
   * same in-flight promise, so a token race never issues duplicate refreshes.
   */
  refreshCredentials(): Promise<void> {
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const hook = this.refreshHook;
    if (hook === undefined) {
      return Promise.resolve();
    }
    const run = async (): Promise<void> => {
      try {
        const next = await hook();
        assertSafeText("Account SID", next.accountSid, 256);
        assertSafeText("Auth token", next.authToken, 4096);
        this.accountSid = next.accountSid;
        this.authToken = next.authToken;
      } finally {
        this.refreshInFlight = null;
      }
    };
    this.refreshInFlight = run();
    return this.refreshInFlight;
  }

  /** Resolves an endpoint path (plus optional query) against the base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (path.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
      throw new Error("Refusing absolute request path");
    }
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    const url = new URL(`${base.origin}${relative}${toQueryString(query)}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Executes one HTTP call with timeout, retry and error mapping. */
  async request<T>(method: string, template: string, params: CallParams = {}): Promise<T> {
    assertSafeHeaders(params.headers);
    assertSafeKeys(params.form);
    assertSafeKeys(params.query);
    if (params.form !== undefined) {
      assertSafePayload(params.form);
    }
    const path = fillPath(template, params.path);
    const url = this.buildUrl(path, params.query);
    const body = params.form === undefined ? undefined : encodeEntries(params.form).toString();
    const external = params.signal ?? this.signal;
    const secrets = this.secrets();
    let refreshed = false;
    let retries = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.headers);
        if (this.accountSid !== undefined && this.authToken !== undefined) {
          headers.set("Authorization", `Basic ${btoa(`${this.accountSid}:${this.authToken}`)}`);
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, value);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshHook !== undefined && !refreshed) {
          refreshed = true;
          await this.refreshCredentials();
          continue;
        }
        if (RETRYABLE.includes(response.status) && retries < this.maxRetries) {
          await sleep(backoff(retries, response.headers.get("Retry-After")));
          retries += 1;
          continue;
        }
        throw new ProxyApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          redactBody(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof ProxyApiError) {
          throw error;
        }
        if (retries < this.maxRetries) {
          await sleep(backoff(retries, null));
          retries += 1;
          continue;
        }
        throw redactError(error, secrets);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  /**
   * Calls an endpoint by operation id.
   *
   * The leading arguments fill the path placeholders in order; a following
   * object supplies query fields (GET) or form fields (POST) plus optional
   * `headers` and `signal` transport options.
   */
  call(operationId: string, ...args: unknown[]): Promise<unknown> {
    let fn = this.compiled.get(operationId);
    if (fn === undefined) {
      const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
      if (endpoint === undefined) {
        throw new Error(`Unknown operation: ${operationId}`);
      }
      fn = this.compile(endpoint);
      this.compiled.set(operationId, fn);
    }
    return fn(...args);
  }

  /** Typed view of {@link ProxyClient.call}. */
  invoke<T>(operationId: string, ...args: unknown[]): Promise<T> {
    return this.call(operationId, ...args) as Promise<T>;
  }

  /** Builds the thin argument-mapping wrapper for one endpoint. */
  private compile(endpoint: EndpointSpec): (...args: unknown[]) => Promise<unknown> {
    const names = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
    const { method, path } = endpoint;
    return async (...args: unknown[]): Promise<unknown> => {
      const pathValues: Record<string, string> = {};
      const query: QueryParams = {};
      const form: Record<string, unknown> = {};
      const headers: Record<string, string> = {};
      let signal: AbortSignal | undefined;
      for (let index = 0; index < args.length; index += 1) {
        const value = args[index];
        if (index < names.length) {
          pathValues[names[index] ?? ""] = String(value);
        } else if (value !== null && typeof value === "object") {
          assertSafeKeys(value);
          assertSafePayload(value);
          const fields = value as Record<string, unknown>;
          for (const key of Object.keys(fields)) {
            const item = fields[key];
            if (key === "headers") {
              Object.assign(headers, item);
            } else if (key === "signal") {
              signal = item as AbortSignal;
            } else if (method === "POST") {
              form[key] = item;
            } else {
              query[PAGE_KEYS[key] ?? key] = item as QueryValue;
            }
          }
        }
      }
      return this.request<unknown>(method, path, {
        path: pathValues,
        query,
        form: method === "POST" ? form : undefined,
        headers,
        signal,
      });
    };
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ProxyClientConfig = {}): ProxyClient {
  return new ProxyClient(config);
}

/** Per-call transport options accepted by every endpoint call. */
export type { RequestOptions };
