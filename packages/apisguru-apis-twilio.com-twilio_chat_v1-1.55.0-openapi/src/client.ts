/**
 * Zero-dependency TypeScript SDK for the Twilio Chat API
 * (`apisguru-apis-twilio.com-twilio_chat_v1-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. Every OpenAPI operation is described once in the
 * endpoint table below; behaviour comes from a single generic request path.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A compact endpoint table row: [method, path, operationId]. */
type Row = readonly [method: string, path: string, operationId: string];

const TABLE: readonly Row[] = [
  ["GET", "/v1/Credentials", "ListCredential"],
  ["POST", "/v1/Credentials", "CreateCredential"],
  ["DELETE", "/v1/Credentials/{Sid}", "DeleteCredential"],
  ["GET", "/v1/Credentials/{Sid}", "FetchCredential"],
  ["POST", "/v1/Credentials/{Sid}", "UpdateCredential"],
  ["GET", "/v1/Services", "ListService"],
  ["POST", "/v1/Services", "CreateService"],
  ["GET", "/v1/Services/{ServiceSid}/Channels", "ListChannel"],
  ["POST", "/v1/Services/{ServiceSid}/Channels", "CreateChannel"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", "ListInvite"],
  ["POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites", "CreateInvite"],
  ["DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", "DeleteInvite"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Invites/{Sid}", "FetchInvite"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members", "ListMember"],
  ["POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members", "CreateMember"],
  ["DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "DeleteMember"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "FetchMember"],
  ["POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Members/{Sid}", "UpdateMember"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", "ListMessage"],
  ["POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages", "CreateMessage"],
  ["DELETE", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "DeleteMessage"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "FetchMessage"],
  ["POST", "/v1/Services/{ServiceSid}/Channels/{ChannelSid}/Messages/{Sid}", "UpdateMessage"],
  ["DELETE", "/v1/Services/{ServiceSid}/Channels/{Sid}", "DeleteChannel"],
  ["GET", "/v1/Services/{ServiceSid}/Channels/{Sid}", "FetchChannel"],
  ["POST", "/v1/Services/{ServiceSid}/Channels/{Sid}", "UpdateChannel"],
  ["GET", "/v1/Services/{ServiceSid}/Roles", "ListRole"],
  ["POST", "/v1/Services/{ServiceSid}/Roles", "CreateRole"],
  ["DELETE", "/v1/Services/{ServiceSid}/Roles/{Sid}", "DeleteRole"],
  ["GET", "/v1/Services/{ServiceSid}/Roles/{Sid}", "FetchRole"],
  ["POST", "/v1/Services/{ServiceSid}/Roles/{Sid}", "UpdateRole"],
  ["GET", "/v1/Services/{ServiceSid}/Users", "ListUser"],
  ["POST", "/v1/Services/{ServiceSid}/Users", "CreateUser"],
  ["DELETE", "/v1/Services/{ServiceSid}/Users/{Sid}", "DeleteUser"],
  ["GET", "/v1/Services/{ServiceSid}/Users/{Sid}", "FetchUser"],
  ["POST", "/v1/Services/{ServiceSid}/Users/{Sid}", "UpdateUser"],
  ["GET", "/v1/Services/{ServiceSid}/Users/{UserSid}/Channels", "ListUserChannel"],
  ["DELETE", "/v1/Services/{Sid}", "DeleteService"],
  ["GET", "/v1/Services/{Sid}", "FetchService"],
  ["POST", "/v1/Services/{Sid}", "UpdateService"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Form-encoded request body. */
export type FormBody = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Twilio Chat server. */
  baseUrl?: string;
  /** Basic-auth user (Twilio Account SID). */
  username?: string;
  /** Basic-auth password (Twilio auth token). */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by {@link OrchidClient.call}. */
export interface RequestOptions {
  /** Values substituted into `{Name}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** Form-encoded request body. */
  body?: FormBody;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://chat.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toForm(body: FormBody | undefined): URLSearchParams | undefined {
  if (!body) {
    return undefined;
  }
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        form.append(key, String(item));
      }
    } else {
      form.append(key, String(value));
    }
  }
  return form;
}

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the Twilio Chat API.
 *
 * @example
 * const client = new OrchidClient({ username: sid, password: token });
 * const services = await client.call("ListService");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly auth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth =
      options.username !== undefined && options.password !== undefined
        ? basicAuth(options.username, options.password)
        : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Operations declared by this SDK, keyed by `operationId`. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one OpenAPI operation by its `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const spec = this.endpoint(operationId);
    if (!spec) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(spec.method, spec.path, options);
  }

  /** Generic request path shared by every endpoint. */
  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const form = toForm(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.auth !== undefined) {
          headers.set("Authorization", this.auth);
        }
        let payload: string | undefined;
        if (form !== undefined && method !== "GET" && method !== "DELETE") {
          payload = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
