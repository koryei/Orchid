/**
 * Zero-dependency TypeScript SDK for the Twilio Chat API
 * (`apisguru-apis-twilio.com-twilio_chat_v3-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/v3/Services/{ServiceSid}/Channels/{Sid}",
    operationId: "UpdateChannel",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Visibility of a Channel. */
export type ChannelType = "public" | "private";

/** Webhook enablement header value accepted by the update operation. */
export type WebhookEnabled = "true" | "false";

/** A Channel resource: a chat/conversation channel with messages and members. */
export interface Channel {
  readonly account_sid: string | null;
  readonly attributes: string | null;
  readonly created_by: string | null;
  readonly date_created: string | null;
  readonly date_updated: string | null;
  readonly friendly_name: string | null;
  readonly members_count: number | null;
  readonly messages_count: number | null;
  readonly messaging_service_sid: string | null;
  readonly service_sid: string | null;
  readonly sid: string | null;
  readonly type: ChannelType | null;
  readonly unique_name: string | null;
  readonly url: string | null;
}

/** Parameters accepted by {@link OrchidClient.updateChannel}. */
export interface UpdateChannelParams {
  /** The unique SID identifier of the Service (`IS` + 32 hex characters). */
  serviceSid: string;
  /** A 34 character string that uniquely identifies this Channel. */
  sid: string;
  /** Messaging Service SID (`MG` + 32 hex characters) to attach. */
  messagingServiceSid?: string;
  /** The Type to migrate this Channel to; only `private` is allowed. */
  type?: ChannelType;
  /** Value of the `X-Twilio-Webhook-Enabled` request header. */
  webhookEnabled?: WebhookEnabled;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Twilio Account SID used for HTTP Basic authentication. */
  accountSid?: string;
  /** Twilio Auth Token used for HTTP Basic authentication. */
  authToken?: string;
  /** Pre-encoded `Authorization` header value, overrides account credentials. */
  authorization?: string;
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

/** Per-call options. */
export interface RequestOptions {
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
const SERVICE_SID_PATTERN = /^IS[0-9a-fA-F]{32}$/;
const MESSAGING_SERVICE_SID_PATTERN = /^MG[0-9a-fA-F]{32}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

function encodeBasic(accountSid: string, authToken: string): string {
  return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
}

/** Fill `{Param}` placeholders in an OpenAPI path template. */
function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Twilio Chat API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const channel = await client.updateChannel({ serviceSid, sid, type: "private" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    if (options.authorization !== undefined) {
      this.authorization = options.authorization;
    } else if (options.accountSid !== undefined && options.authToken !== undefined) {
      this.authorization = encodeBasic(options.accountSid, options.authToken);
    } else {
      this.authorization = undefined;
    }
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /v3/Services/{ServiceSid}/Channels/{Sid}` — update a specific Channel.
   */
  async updateChannel(params: UpdateChannelParams, options: RequestOptions = {}): Promise<Channel> {
    if (!SERVICE_SID_PATTERN.test(params.serviceSid)) {
      throw new Error("serviceSid must match ^IS[0-9a-fA-F]{32}$");
    }
    if (params.sid.length === 0) {
      throw new Error("sid must be a non-empty string");
    }
    if (
      params.messagingServiceSid !== undefined &&
      !MESSAGING_SERVICE_SID_PATTERN.test(params.messagingServiceSid)
    ) {
      throw new Error("messagingServiceSid must match ^MG[0-9a-fA-F]{32}$");
    }
    if (params.type !== undefined && params.type !== "private") {
      throw new Error("type can only be migrated to private");
    }

    const path = fillPath("/v3/Services/{ServiceSid}/Channels/{Sid}", {
      ServiceSid: params.serviceSid,
      Sid: params.sid,
    });

    const form = new URLSearchParams();
    if (params.messagingServiceSid !== undefined) {
      form.set("MessagingServiceSid", params.messagingServiceSid);
    }
    if (params.type !== undefined) {
      form.set("Type", params.type);
    }

    const extraHeaders: Record<string, string> = {};
    if (params.webhookEnabled !== undefined) {
      extraHeaders["X-Twilio-Webhook-Enabled"] = params.webhookEnabled;
    }

    return this.request<Channel>("POST", path, {
      body: form.toString(),
      headers: extraHeaders,
      signal: options.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      body?: string;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: init.body,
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
