/**
 * Zero-dependency TypeScript SDK for the Botschaft messaging API (0.1.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-botschaft.local-0.1.0-openapi.json`.
 */
import type {
  Config,
  DiscordMessageRequest,
  JsonValue,
  SlackMessageRequest,
  SnsMessageRequest,
  TwilioMessageRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link BotschaftClient}. */
export interface BotschaftClientOptions {
  /** API root, defaults to `http://botschaft.local`. */
  baseUrl?: string;
  /** Optional bearer token sent in the `authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class BotschaftApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BotschaftApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://botschaft.local";

/** Query parameters accepted by a request; `undefined` values are dropped. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Joins the configured base URL with an API path, rejecting anything that
 * could escape the configured origin (SSRF / protocol smuggling).
 */
export function buildUrl(baseUrl: string, path: string, query?: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/")) {
    throw new Error(`API path must start with "/": ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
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
  if (err instanceof BotschaftApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
}

/** Typed client for the Botschaft messaging API. */
export class BotschaftClient {
  readonly baseUrl: string;
  private readonly authorization?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: BotschaftClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.token === undefined ? undefined : `Bearer ${options.token}`;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, options.body);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof BotschaftApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, body: unknown): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.authorization) {
      headers.set("authorization", this.authorization);
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new BotschaftApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- config ------------------------------------------------------------

  /** Return the runtime configuration of the deployment. */
  getConfig(): Promise<Config> {
    return this.request<Config>("GET", "/config");
  }

  // ---- discord -----------------------------------------------------------

  /** Send a Discord message from query parameters. */
  discordGet(params: { channel: string; message?: string; base64_message?: string }): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/discord", { query: { ...params } });
  }

  /** Send a Discord message from a JSON body. */
  discordPost(body: DiscordMessageRequest): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/discord", { body });
  }

  // ---- slack -------------------------------------------------------------

  /** Send a Slack message from query parameters. */
  slackGet(params: { channel: string; message?: string; base64_message?: string }): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/slack", { query: { ...params } });
  }

  /** Send a Slack message from a JSON body. */
  slackPost(body: SlackMessageRequest): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/slack", { body });
  }

  // ---- sns ---------------------------------------------------------------

  /** Publish an SNS message from query parameters. */
  snsGet(params: { message?: string; base64_message?: string } = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/sns", { query: { ...params } });
  }

  /** Publish an SNS message from a JSON body. */
  snsPost(body: SnsMessageRequest): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/sns", { body });
  }

  // ---- topic -------------------------------------------------------------

  /** Publish a message to a named topic. */
  topicGet(params: { topicName: string; message?: string; base64_message?: string }): Promise<JsonValue> {
    const { topicName, ...query } = params;
    return this.request<JsonValue>("GET", `/topic/${encodeURIComponent(topicName)}`, { query });
  }

  // ---- twilio ------------------------------------------------------------

  /** Send a Twilio message from query parameters. */
  twilioGet(params: { to: string; message?: string; base64_message?: string }): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/twilio", { query: { ...params } });
  }

  /** Send a Twilio message from a JSON body. */
  twilioPost(body: TwilioMessageRequest): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/twilio", { body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/config", operationId: "config_config_get" },
  { method: "GET", path: "/discord", operationId: "discord_get_discord_get" },
  { method: "POST", path: "/discord", operationId: "discord_post_discord_post" },
  { method: "GET", path: "/slack", operationId: "slack_get_slack_get" },
  { method: "POST", path: "/slack", operationId: "slack_post_slack_post" },
  { method: "GET", path: "/sns", operationId: "sns_get_sns_get" },
  { method: "POST", path: "/sns", operationId: "sns_post_sns_post" },
  { method: "GET", path: "/topic/{topic_name}", operationId: "topic_topic__topic_name__get" },
  { method: "GET", path: "/twilio", operationId: "twilio_message_get_twilio_get" },
  { method: "POST", path: "/twilio", operationId: "twilio_message_post_twilio_post" },
];
