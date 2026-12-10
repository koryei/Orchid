/**
 * Zero-dependency TypeScript SDK for the HubSpot Webhooks API (v3).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  BatchInputSubscriptionBatchUpdateRequest,
  BatchResponseSubscriptionResponse,
  BatchResponseSubscriptionResponseWithErrors,
  ErrorResponse,
  SettingsChangeRequest,
  SettingsResponse,
  SubscriptionCreateRequest,
  SubscriptionListResponse,
  SubscriptionPatchRequest,
  SubscriptionResponse,
} from "./types";

/** Default API origin (the HubSpot API). */
export const DEFAULT_BASE_URL = "https://api.hubapi.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** An API key, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link WebhooksClient}. */
export interface WebhooksClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /**
   * HubSpot private-app key. Sent as the `hapikey` query parameter, matching the
   * `developer_hapikey` security scheme declared by the OpenAPI document.
   */
  apiKey?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_SETTINGS: EndpointSpec = {
  method: "GET",
  path: "/webhooks/v3/{appId}/settings",
  operationId: "get-/webhooks/v3/{appId}/settings_getAll",
};

const EP_SETTINGS_CLEAR: EndpointSpec = {
  method: "DELETE",
  path: "/webhooks/v3/{appId}/settings",
  operationId: "delete-/webhooks/v3/{appId}/settings_clear",
};

const EP_SETTINGS_CONFIGURE: EndpointSpec = {
  method: "PUT",
  path: "/webhooks/v3/{appId}/settings",
  operationId: "put-/webhooks/v3/{appId}/settings_configure",
};

const EP_SUBSCRIPTIONS: EndpointSpec = {
  method: "GET",
  path: "/webhooks/v3/{appId}/subscriptions",
  operationId: "get-/webhooks/v3/{appId}/subscriptions_getAll",
};

const EP_SUBSCRIPTIONS_CREATE: EndpointSpec = {
  method: "POST",
  path: "/webhooks/v3/{appId}/subscriptions",
  operationId: "post-/webhooks/v3/{appId}/subscriptions_create",
};

const EP_SUBSCRIPTIONS_BATCH_UPDATE: EndpointSpec = {
  method: "POST",
  path: "/webhooks/v3/{appId}/subscriptions/batch/update",
  operationId: "post-/webhooks/v3/{appId}/subscriptions/batch/update_updateBatch",
};

const EP_SUBSCRIPTION_ARCHIVE: EndpointSpec = {
  method: "DELETE",
  path: "/webhooks/v3/{appId}/subscriptions/{subscriptionId}",
  operationId: "delete-/webhooks/v3/{appId}/subscriptions/{subscriptionId}_archive",
};

const EP_SUBSCRIPTION_GET: EndpointSpec = {
  method: "GET",
  path: "/webhooks/v3/{appId}/subscriptions/{subscriptionId}",
  operationId: "get-/webhooks/v3/{appId}/subscriptions/{subscriptionId}_getById",
};

const EP_SUBSCRIPTION_UPDATE: EndpointSpec = {
  method: "PATCH",
  path: "/webhooks/v3/{appId}/subscriptions/{subscriptionId}",
  operationId: "patch-/webhooks/v3/{appId}/subscriptions/{subscriptionId}_update",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_SETTINGS,
  EP_SETTINGS_CLEAR,
  EP_SETTINGS_CONFIGURE,
  EP_SUBSCRIPTIONS,
  EP_SUBSCRIPTIONS_CREATE,
  EP_SUBSCRIPTIONS_BATCH_UPDATE,
  EP_SUBSCRIPTION_ARCHIVE,
  EP_SUBSCRIPTION_GET,
  EP_SUBSCRIPTION_UPDATE,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return undefined;
}

/** Client for the HubSpot Webhooks API. */
export class WebhooksClient {
  readonly baseUrl: string;
  private readonly config: WebhooksClientConfig;

  constructor(config: WebhooksClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async apiKey(): Promise<string | undefined> {
    const key = this.config.apiKey;
    if (!key) return undefined;
    const value = typeof key === "function" ? await key() : key;
    return value.length > 0 ? value : undefined;
  }

  private async buildUrl(
    endpoint: EndpointSpec,
    pathParams?: Record<string, string | number | boolean>,
  ): Promise<string> {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const key = await this.apiKey();
    if (key) {
      url.searchParams.set("hapikey", key);
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = await this.buildUrl(endpoint, options.pathParams);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed as ErrorResponse);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Read the webhook settings configured for an app. */
  getSettings(appId: number, options?: RequestOptions): Promise<SettingsResponse> {
    return this.request<SettingsResponse>(EP_SETTINGS, { ...options, pathParams: { appId } });
  }

  /** Clear the webhook settings configured for an app. */
  clearSettings(appId: number, options?: RequestOptions): Promise<void> {
    return this.request<void>(EP_SETTINGS_CLEAR, { ...options, pathParams: { appId } });
  }

  /** Create or replace the webhook settings for an app. */
  configureSettings(
    appId: number,
    body: SettingsChangeRequest,
    options?: RequestOptions,
  ): Promise<SettingsResponse> {
    return this.request<SettingsResponse>(EP_SETTINGS_CONFIGURE, {
      ...options,
      pathParams: { appId },
      body,
    });
  }

  /** List every event subscription configured for an app. */
  getSubscriptions(appId: number, options?: RequestOptions): Promise<SubscriptionListResponse> {
    return this.request<SubscriptionListResponse>(EP_SUBSCRIPTIONS, {
      ...options,
      pathParams: { appId },
    });
  }

  /** Create a new event subscription for an app. */
  createSubscription(
    appId: number,
    body: SubscriptionCreateRequest,
    options?: RequestOptions,
  ): Promise<SubscriptionResponse> {
    return this.request<SubscriptionResponse>(EP_SUBSCRIPTIONS_CREATE, {
      ...options,
      pathParams: { appId },
      body,
    });
  }

  /** Activate or pause many subscriptions in one request. */
  updateSubscriptionsBatch(
    appId: number,
    body: BatchInputSubscriptionBatchUpdateRequest,
    options?: RequestOptions,
  ): Promise<BatchResponseSubscriptionResponse | BatchResponseSubscriptionResponseWithErrors> {
    return this.request<
      BatchResponseSubscriptionResponse | BatchResponseSubscriptionResponseWithErrors
    >(EP_SUBSCRIPTIONS_BATCH_UPDATE, { ...options, pathParams: { appId }, body });
  }

  /** Archive (delete) a single event subscription. */
  archiveSubscription(
    appId: number,
    subscriptionId: number,
    options?: RequestOptions,
  ): Promise<void> {
    return this.request<void>(EP_SUBSCRIPTION_ARCHIVE, {
      ...options,
      pathParams: { appId, subscriptionId },
    });
  }

  /** Read a single event subscription by id. */
  getSubscription(
    appId: number,
    subscriptionId: number,
    options?: RequestOptions,
  ): Promise<SubscriptionResponse> {
    return this.request<SubscriptionResponse>(EP_SUBSCRIPTION_GET, {
      ...options,
      pathParams: { appId, subscriptionId },
    });
  }

  /** Update a single event subscription. */
  updateSubscription(
    appId: number,
    subscriptionId: number,
    body: SubscriptionPatchRequest,
    options?: RequestOptions,
  ): Promise<SubscriptionResponse> {
    return this.request<SubscriptionResponse>(EP_SUBSCRIPTION_UPDATE, {
      ...options,
      pathParams: { appId, subscriptionId },
      body,
    });
  }
}

/** Create a {@link WebhooksClient}. */
export function createClient(config: WebhooksClientConfig = {}): WebhooksClient {
  return new WebhooksClient(config);
}
