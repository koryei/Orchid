/**
 * Zero-dependency TypeScript SDK for the Twilio Notify API v1 (1.55.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-twilio.com-twilio_notify_v1-1.55.0-openapi.json`.
 */
import type {
  Binding,
  BindingPage,
  CreateBindingBody,
  CreateCredentialBody,
  CreateNotificationBody,
  CreateServiceBody,
  Credential,
  CredentialPage,
  ListBindingParams,
  ListCredentialParams,
  ListServiceParams,
  Notification,
  Service,
  ServicePage,
  UpdateCredentialBody,
  UpdateServiceBody,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link NotifyClient}. */
export interface NotifyClientOptions {
  /** API root, defaults to `https://notify.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used as the HTTP Basic username. */
  accountSid?: string;
  /** Twilio auth token used as the HTTP Basic password. */
  authToken?: string;
  /** Async credential supplier, invoked before every request. */
  getCredentials?: () =>
    | Promise<{ accountSid: string; authToken: string } | undefined>
    | { accountSid: string; authToken: string }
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
  query?: Record<string, string | number | boolean | string[] | undefined>;
  form?: Record<string, unknown> | undefined;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class NotifyApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NotifyApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://notify.twilio.com";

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

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | string[] | undefined>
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
      if (value === undefined) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/**
 * Serialises Twilio form parameters: scalars become strings, arrays become
 * repeated keys and objects become JSON documents (as Twilio expects for
 * payload fields such as `Apn`, `Fcm`, `Gcm`, `Sms` and `Data`).
 */
export function toFormBody(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  const append = (key: string, value: unknown): void => {
    if (value === undefined || value === null) {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        append(key, item);
      }
      return;
    }
    if (typeof value === "object") {
      search.append(key, JSON.stringify(value));
      return;
    }
    search.append(key, String(value));
  };
  for (const [key, value] of Object.entries(params)) {
    append(key, value);
  }
  return search.toString();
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
  if (err instanceof NotifyApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Typed client for the Twilio Notify API v1. */
export class NotifyClient {
  readonly baseUrl: string;
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly getCredentials?: NotifyClientOptions["getCredentials"];
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: NotifyClientOptions = {}) {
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

  /** Low-level transport with retries, timeouts and abort support. */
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
          err instanceof NotifyApiError && err.retryAfterMs !== undefined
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
    const credentials = this.getCredentials ? await this.getCredentials() : undefined;
    const accountSid = credentials?.accountSid ?? this.accountSid;
    const authToken = credentials?.authToken ?? this.authToken;
    if (accountSid !== undefined && authToken !== undefined) {
      headers.set("Authorization", rejectHeaderInjection(`Basic ${base64(`${accountSid}:${authToken}`)}`));
    }
    let payload: string | undefined;
    if (opts.form !== undefined) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
      payload = toFormBody(opts.form);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new NotifyApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- credentials --------------------------------------------------------

  /** `GET /v1/Credentials` - Lists credentials. */
  listCredentials(params: ListCredentialParams = {}): Promise<CredentialPage> {
    return this.request<CredentialPage>("GET", "/v1/Credentials", { query: { ...params } });
  }

  /** `POST /v1/Credentials` - Creates a credential. */
  createCredential(body: CreateCredentialBody): Promise<Credential> {
    return this.request<Credential>("POST", "/v1/Credentials", { form: { ...body } });
  }

  /** `DELETE /v1/Credentials/{Sid}` - Deletes a credential. */
  async deleteCredential(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Credentials/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/Credentials/{Sid}` - Fetches a credential. */
  fetchCredential(sid: string): Promise<Credential> {
    return this.request<Credential>("GET", "/v1/Credentials/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/Credentials/{Sid}` - Updates a credential. */
  updateCredential(sid: string, body: UpdateCredentialBody = {}): Promise<Credential> {
    return this.request<Credential>("POST", "/v1/Credentials/{Sid}", {
      pathParams: { Sid: sid },
      form: { ...body },
    });
  }

  // ---- services -----------------------------------------------------------

  /** `GET /v1/Services` - Lists services. */
  listServices(params: ListServiceParams = {}): Promise<ServicePage> {
    return this.request<ServicePage>("GET", "/v1/Services", { query: { ...params } });
  }

  /** `POST /v1/Services` - Creates a service. */
  createService(body: CreateServiceBody = {}): Promise<Service> {
    return this.request<Service>("POST", "/v1/Services", { form: { ...body } });
  }

  /** `DELETE /v1/Services/{Sid}` - Deletes a service. */
  async deleteService(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Services/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/Services/{Sid}` - Fetches a service. */
  fetchService(sid: string): Promise<Service> {
    return this.request<Service>("GET", "/v1/Services/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `POST /v1/Services/{Sid}` - Updates a service. */
  updateService(sid: string, body: UpdateServiceBody = {}): Promise<Service> {
    return this.request<Service>("POST", "/v1/Services/{Sid}", {
      pathParams: { Sid: sid },
      form: { ...body },
    });
  }

  // ---- bindings -----------------------------------------------------------

  /** `GET /v1/Services/{ServiceSid}/Bindings` - Lists bindings of a service. */
  listBindings(serviceSid: string, params: ListBindingParams = {}): Promise<BindingPage> {
    return this.request<BindingPage>("GET", "/v1/Services/{ServiceSid}/Bindings", {
      pathParams: { ServiceSid: serviceSid },
      query: { ...params },
    });
  }

  /** `POST /v1/Services/{ServiceSid}/Bindings` - Creates a binding. */
  createBinding(serviceSid: string, body: CreateBindingBody): Promise<Binding> {
    return this.request<Binding>("POST", "/v1/Services/{ServiceSid}/Bindings", {
      pathParams: { ServiceSid: serviceSid },
      form: { ...body },
    });
  }

  /** `DELETE /v1/Services/{ServiceSid}/Bindings/{Sid}` - Deletes a binding. */
  async deleteBinding(serviceSid: string, sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Services/{ServiceSid}/Bindings/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  /** `GET /v1/Services/{ServiceSid}/Bindings/{Sid}` - Fetches a binding. */
  fetchBinding(serviceSid: string, sid: string): Promise<Binding> {
    return this.request<Binding>("GET", "/v1/Services/{ServiceSid}/Bindings/{Sid}", {
      pathParams: { ServiceSid: serviceSid, Sid: sid },
    });
  }

  // ---- notifications ------------------------------------------------------

  /** `POST /v1/Services/{ServiceSid}/Notifications` - Sends a notification. */
  createNotification(serviceSid: string, body: CreateNotificationBody = {}): Promise<Notification> {
    return this.request<Notification>("POST", "/v1/Services/{ServiceSid}/Notifications", {
      pathParams: { ServiceSid: serviceSid },
      form: { ...body },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Credentials", operationId: "ListCredential" },
  { method: "POST", path: "/v1/Credentials", operationId: "CreateCredential" },
  { method: "DELETE", path: "/v1/Credentials/{Sid}", operationId: "DeleteCredential" },
  { method: "GET", path: "/v1/Credentials/{Sid}", operationId: "FetchCredential" },
  { method: "POST", path: "/v1/Credentials/{Sid}", operationId: "UpdateCredential" },
  { method: "GET", path: "/v1/Services", operationId: "ListService" },
  { method: "POST", path: "/v1/Services", operationId: "CreateService" },
  { method: "DELETE", path: "/v1/Services/{Sid}", operationId: "DeleteService" },
  { method: "GET", path: "/v1/Services/{Sid}", operationId: "FetchService" },
  { method: "POST", path: "/v1/Services/{Sid}", operationId: "UpdateService" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Bindings", operationId: "ListBinding" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Bindings", operationId: "CreateBinding" },
  { method: "DELETE", path: "/v1/Services/{ServiceSid}/Bindings/{Sid}", operationId: "DeleteBinding" },
  { method: "GET", path: "/v1/Services/{ServiceSid}/Bindings/{Sid}", operationId: "FetchBinding" },
  { method: "POST", path: "/v1/Services/{ServiceSid}/Notifications", operationId: "CreateNotification" },
];
