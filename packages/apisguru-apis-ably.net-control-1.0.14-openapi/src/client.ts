/**
 * Zero-dependency TypeScript SDK for the Ably Control API v1 (1.0.14).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `FormData`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-ably.net-control-1.0.14-openapi.json`.
 */
import type {
  AppPatch,
  AppPkcs12,
  AppPost,
  AppResponse,
  KeyPatch,
  KeyPost,
  KeyResponse,
  MeResponse,
  NamespacePatch,
  NamespacePost,
  NamespaceResponse,
  QueuePost,
  QueueResponse,
  RulePatch,
  RulePost,
  RuleResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ControlClient}. */
export interface ControlClientOptions {
  /** API root, defaults to `https://control.ably.net/v1`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ControlClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ControlApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ControlApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://control.ably.net/v1";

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
  if (err instanceof ControlApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Ably Control API v1. */
export class ControlClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ControlClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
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
          err instanceof ControlApiError && err.retryAfterMs !== undefined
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
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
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
      const error = new ControlApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- apps ---------------------------------------------------------------

  /** `GET /accounts/{account_id}/apps` - Lists apps. */
  listApps(accountId: string): Promise<AppResponse[]> {
    return this.request<AppResponse[]>("GET", "/accounts/{account_id}/apps", { pathParams: { account_id: accountId } });
  }

  /** `POST /accounts/{account_id}/apps` - Creates an app. */
  createApp(accountId: string, body: AppPost): Promise<AppResponse> {
    return this.request<AppResponse>("POST", "/accounts/{account_id}/apps", {
      pathParams: { account_id: accountId },
      body,
    });
  }

  /** `PATCH /apps/{id}` - Updates an app. */
  updateApp(id: string, body: AppPatch): Promise<AppResponse> {
    return this.request<AppResponse>("PATCH", "/apps/{id}", { pathParams: { id }, body });
  }

  /** `DELETE /apps/{id}` - Deletes an app. */
  async deleteApp(id: string): Promise<void> {
    await this.request<void>("DELETE", "/apps/{id}", { pathParams: { id } });
  }

  /** `POST /apps/{id}/pkcs12` - Updates app APNs info from a `.p12` file. */
  uploadApnsP12(id: string, body: AppPkcs12): Promise<AppResponse> {
    const form = new FormData();
    form.set("p12File", body.p12File);
    form.set("p12Pass", body.p12Pass);
    return this.request<AppResponse>("POST", "/apps/{id}/pkcs12", { pathParams: { id }, body: form });
  }

  // ---- keys ---------------------------------------------------------------

  /** `GET /apps/{app_id}/keys` - Lists app keys. */
  listKeys(appId: string): Promise<KeyResponse[]> {
    return this.request<KeyResponse[]>("GET", "/apps/{app_id}/keys", { pathParams: { app_id: appId } });
  }

  /** `POST /apps/{app_id}/keys` - Creates a key. */
  createKey(appId: string, body: KeyPost): Promise<KeyResponse> {
    return this.request<KeyResponse>("POST", "/apps/{app_id}/keys", { pathParams: { app_id: appId }, body });
  }

  /** `PATCH /apps/{app_id}/keys/{key_id}` - Updates a key. */
  updateKey(appId: string, keyId: string, body: KeyPatch): Promise<KeyResponse> {
    return this.request<KeyResponse>("PATCH", "/apps/{app_id}/keys/{key_id}", {
      pathParams: { app_id: appId, key_id: keyId },
      body,
    });
  }

  /** `POST /apps/{app_id}/keys/{key_id}/revoke` - Revokes a key. */
  async revokeKey(appId: string, keyId: string): Promise<void> {
    await this.request<void>("POST", "/apps/{app_id}/keys/{key_id}/revoke", {
      pathParams: { app_id: appId, key_id: keyId },
    });
  }

  // ---- namespaces ---------------------------------------------------------

  /** `GET /apps/{app_id}/namespaces` - Lists namespaces. */
  listNamespaces(appId: string): Promise<NamespaceResponse[]> {
    return this.request<NamespaceResponse[]>("GET", "/apps/{app_id}/namespaces", { pathParams: { app_id: appId } });
  }

  /** `POST /apps/{app_id}/namespaces` - Creates a namespace. */
  createNamespace(appId: string, body: NamespacePost): Promise<NamespaceResponse> {
    return this.request<NamespaceResponse>("POST", "/apps/{app_id}/namespaces", {
      pathParams: { app_id: appId },
      body,
    });
  }

  /** `PATCH /apps/{app_id}/namespaces/{namespace_id}` - Updates a namespace. */
  updateNamespace(appId: string, namespaceId: string, body: NamespacePatch): Promise<NamespaceResponse> {
    return this.request<NamespaceResponse>("PATCH", "/apps/{app_id}/namespaces/{namespace_id}", {
      pathParams: { app_id: appId, namespace_id: namespaceId },
      body,
    });
  }

  /** `DELETE /apps/{app_id}/namespaces/{namespace_id}` - Deletes a namespace. */
  async deleteNamespace(appId: string, namespaceId: string): Promise<void> {
    await this.request<void>("DELETE", "/apps/{app_id}/namespaces/{namespace_id}", {
      pathParams: { app_id: appId, namespace_id: namespaceId },
    });
  }

  // ---- queues -------------------------------------------------------------

  /** `GET /apps/{app_id}/queues` - Lists queues. */
  listQueues(appId: string): Promise<QueueResponse[]> {
    return this.request<QueueResponse[]>("GET", "/apps/{app_id}/queues", { pathParams: { app_id: appId } });
  }

  /** `POST /apps/{app_id}/queues` - Creates a queue. */
  createQueue(appId: string, body: QueuePost): Promise<QueueResponse> {
    return this.request<QueueResponse>("POST", "/apps/{app_id}/queues", { pathParams: { app_id: appId }, body });
  }

  /** `DELETE /apps/{app_id}/queues/{queue_id}` - Deletes a queue. */
  async deleteQueue(appId: string, queueId: string): Promise<void> {
    await this.request<void>("DELETE", "/apps/{app_id}/queues/{queue_id}", {
      pathParams: { app_id: appId, queue_id: queueId },
    });
  }

  // ---- integration rules --------------------------------------------------

  /** `GET /apps/{app_id}/rules` - Lists Reactor rules. */
  listRules(appId: string): Promise<RuleResponse[]> {
    return this.request<RuleResponse[]>("GET", "/apps/{app_id}/rules", { pathParams: { app_id: appId } });
  }

  /** `POST /apps/{app_id}/rules` - Creates a Reactor rule. */
  createRule(appId: string, body: RulePost): Promise<RuleResponse> {
    return this.request<RuleResponse>("POST", "/apps/{app_id}/rules", { pathParams: { app_id: appId }, body });
  }

  /** `GET /apps/{app_id}/rules/{rule_id}` - Gets a Reactor rule by ID. */
  getRule(appId: string, ruleId: string): Promise<RuleResponse> {
    return this.request<RuleResponse>("GET", "/apps/{app_id}/rules/{rule_id}", {
      pathParams: { app_id: appId, rule_id: ruleId },
    });
  }

  /** `PATCH /apps/{app_id}/rules/{rule_id}` - Updates a Reactor rule. */
  updateRule(appId: string, ruleId: string, body: RulePatch): Promise<RuleResponse> {
    return this.request<RuleResponse>("PATCH", "/apps/{app_id}/rules/{rule_id}", {
      pathParams: { app_id: appId, rule_id: ruleId },
      body,
    });
  }

  /** `DELETE /apps/{app_id}/rules/{rule_id}` - Deletes a Reactor rule. */
  async deleteRule(appId: string, ruleId: string): Promise<void> {
    await this.request<void>("DELETE", "/apps/{app_id}/rules/{rule_id}", {
      pathParams: { app_id: appId, rule_id: ruleId },
    });
  }

  // ---- tokens -------------------------------------------------------------

  /** `GET /me` - Get token details. */
  getMe(): Promise<MeResponse> {
    return this.request<MeResponse>("GET", "/me");
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/accounts/{account_id}/apps", operationId: "listApps" },
  { method: "POST", path: "/accounts/{account_id}/apps", operationId: "createApp" },
  { method: "GET", path: "/apps/{app_id}/keys", operationId: "listKeys" },
  { method: "POST", path: "/apps/{app_id}/keys", operationId: "createKey" },
  { method: "PATCH", path: "/apps/{app_id}/keys/{key_id}", operationId: "updateKey" },
  { method: "POST", path: "/apps/{app_id}/keys/{key_id}/revoke", operationId: "revokeKey" },
  { method: "GET", path: "/apps/{app_id}/namespaces", operationId: "listNamespaces" },
  { method: "POST", path: "/apps/{app_id}/namespaces", operationId: "createNamespace" },
  { method: "DELETE", path: "/apps/{app_id}/namespaces/{namespace_id}", operationId: "deleteNamespace" },
  { method: "PATCH", path: "/apps/{app_id}/namespaces/{namespace_id}", operationId: "updateNamespace" },
  { method: "GET", path: "/apps/{app_id}/queues", operationId: "listQueues" },
  { method: "POST", path: "/apps/{app_id}/queues", operationId: "createQueue" },
  { method: "DELETE", path: "/apps/{app_id}/queues/{queue_id}", operationId: "deleteQueue" },
  { method: "GET", path: "/apps/{app_id}/rules", operationId: "listRules" },
  { method: "POST", path: "/apps/{app_id}/rules", operationId: "createRule" },
  { method: "DELETE", path: "/apps/{app_id}/rules/{rule_id}", operationId: "deleteRule" },
  { method: "GET", path: "/apps/{app_id}/rules/{rule_id}", operationId: "getRule" },
  { method: "PATCH", path: "/apps/{app_id}/rules/{rule_id}", operationId: "updateRule" },
  { method: "DELETE", path: "/apps/{id}", operationId: "deleteApp" },
  { method: "PATCH", path: "/apps/{id}", operationId: "updateApp" },
  { method: "POST", path: "/apps/{id}/pkcs12", operationId: "uploadApnsP12" },
  { method: "GET", path: "/me", operationId: "getMe" },
];
