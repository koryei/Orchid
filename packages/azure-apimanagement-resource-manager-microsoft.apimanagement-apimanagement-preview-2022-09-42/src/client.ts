/**
 * Zero-dependency TypeScript SDK for the Azure API Management NamedValue
 * resource manager API (`2022-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-42.json`.
 */
import type {
  EntityTagResult,
  ErrorResponse,
  ListNamedValuesQuery,
  NamedValueCollection,
  NamedValueContract,
  NamedValueCreateContract,
  NamedValueSecretContract,
  NamedValueUpdateParameters,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** Management plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id (also settable per call). */
  subscriptionId?: string;
  /** Static bearer token. Prefer {@link ApiManagementClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API version query value, defaults to `2022-09-01-preview`. */
  apiVersion?: string;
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Long-running-operation polling options. */
export interface PollOptions {
  /** Maximum number of `Location` polls, defaults to 20. */
  maxAttempts?: number;
  /** Delay between polls in milliseconds, defaults to 25. */
  intervalMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const NAMED_VALUES_SEGMENT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/namedValues";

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

function assertSameOrigin(target: string, origin: string): string {
  const parsed = new URL(target, origin);
  if (parsed.origin !== origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return parsed.toString();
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
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Raw response envelope used by long-running operations. */
interface RawResult {
  status: number;
  headers: Headers;
  body: unknown;
  location?: string;
}

/** Typed client for the Azure API Management NamedValue resource manager API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const response = await this.send(method, url, opts);
    if (response.status >= 200 && response.status < 300) {
      return response.body as T;
    }
    throw this.toError(method, url, response);
  }

  private toError(method: string, url: string, response: RawResult): ApiManagementError {
    const error = new ApiManagementError(
      `HTTP ${response.status} for ${method} ${url}`,
      response.status,
      (response.body as ErrorResponse | undefined) ?? undefined
    );
    const retryAfter = Number(response.headers.get("Retry-After") ?? "");
    if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
      error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
    }
    return error;
  }

  private async authHeaders(extra?: Record<string, string>): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (extra) {
      for (const [key, value] of Object.entries(extra)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    return headers;
  }

  /** Performs one HTTP exchange without retries, returning status, headers and parsed body. */
  private async send(method: string, url: string, opts: RequestOptions = {}): Promise<RawResult> {
    const headers = await this.authHeaders(opts.headers);
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const location = response.headers.get("Location") ?? undefined;
      const result: RawResult = { status: response.status, headers: response.headers, body: parseBody(text) };
      if (location !== undefined) {
        result.location = location;
      }
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  private scope(subscriptionId: string | undefined, resourceGroupName: string, serviceName: string) {
    const subscription = subscriptionId ?? this.subscriptionId;
    if (!subscription) {
      throw new Error("subscriptionId is required (pass it to the client or to the method)");
    }
    return { subscriptionId: subscription, resourceGroupName, serviceName };
  }

  private namedValuesPath(suffix = ""): string {
    return `${NAMED_VALUES_SEGMENT}${suffix}`;
  }

  private withApiVersion(url: string): string {
    const parsed = new URL(url);
    if (!parsed.searchParams.has("api-version")) {
      parsed.searchParams.set("api-version", this.apiVersion);
    }
    return parsed.toString();
  }

  /** Polls the `Location` header of a long-running operation until it completes. */
  private async poll(initial: RawResult, options: PollOptions): Promise<unknown> {
    const maxAttempts = options.maxAttempts ?? 20;
    const intervalMs = options.intervalMs ?? 25;
    let current = initial;
    let location = initial.location;
    for (let attempt = 0; attempt < maxAttempts && location !== undefined; attempt++) {
      await sleep(intervalMs);
      const url = assertSameOrigin(location, new URL(this.baseUrl).origin);
      current = await this.send("GET", url);
      if (current.status === 202) {
        location = current.location;
        continue;
      }
      if (current.status >= 200 && current.status < 300) {
        return current.body;
      }
      throw this.toError("GET", url, current);
    }
    return current.body;
  }

  // ---- named values -------------------------------------------------------

  /** `GET .../namedValues` - `NamedValue_ListByService`. */
  listByService(
    resourceGroupName: string,
    serviceName: string,
    query: ListNamedValuesQuery = {},
    subscriptionId?: string
  ): Promise<NamedValueCollection> {
    return this.request<NamedValueCollection>("GET", this.namedValuesPath(), {
      pathParams: this.scope(subscriptionId, resourceGroupName, serviceName),
      query: {
        $filter: query.filter,
        $top: query.top,
        $skip: query.skip,
        isKeyVaultRefreshFailed: query.isKeyVaultRefreshFailed,
        "api-version": this.apiVersion,
      },
    });
  }

  /** `HEAD .../namedValues/{namedValueId}` - `NamedValue_GetEntityTag`. */
  async getEntityTag(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    subscriptionId?: string
  ): Promise<EntityTagResult> {
    const url = this.withApiVersion(
      buildUrl(this.baseUrl, this.namedValuesPath("/{namedValueId}"), {
        ...this.scope(subscriptionId, resourceGroupName, serviceName),
        namedValueId,
      })
    );
    const response = await this.send("HEAD", url);
    if (response.status < 200 || response.status >= 300) {
      throw this.toError("HEAD", url, response);
    }
    const etag = response.headers.get("ETag") ?? response.headers.get("etag");
    return etag === null ? { status: response.status } : { status: response.status, etag };
  }

  /** `GET .../namedValues/{namedValueId}` - `NamedValue_Get`. */
  get(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    subscriptionId?: string
  ): Promise<NamedValueContract> {
    return this.request<NamedValueContract>("GET", this.namedValuesPath("/{namedValueId}"), {
      pathParams: { ...this.scope(subscriptionId, resourceGroupName, serviceName), namedValueId },
      query: { "api-version": this.apiVersion },
    });
  }

  /**
   * `PUT .../namedValues/{namedValueId}` - `NamedValue_CreateOrUpdate`.
   * Long-running: a `202` answer is resolved by polling its `Location` header.
   */
  async createOrUpdate(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    body: NamedValueCreateContract,
    ifMatch?: string,
    subscriptionId?: string,
    poll: PollOptions = {}
  ): Promise<NamedValueContract> {
    const url = buildUrl(this.baseUrl, this.namedValuesPath("/{namedValueId}"), {
      ...this.scope(subscriptionId, resourceGroupName, serviceName),
      namedValueId,
    });
    const response = await this.send("PUT", this.withApiVersion(url), {
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
    });
    if (response.status === 202) {
      return (await this.poll(response, poll)) as NamedValueContract;
    }
    if (response.status >= 200 && response.status < 300) {
      return response.body as NamedValueContract;
    }
    throw this.toError("PUT", url, response);
  }

  /** `PATCH .../namedValues/{namedValueId}` - `NamedValue_Update` (requires `If-Match`). */
  async update(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    body: NamedValueUpdateParameters,
    ifMatch: string,
    subscriptionId?: string,
    poll: PollOptions = {}
  ): Promise<NamedValueContract> {
    const url = buildUrl(this.baseUrl, this.namedValuesPath("/{namedValueId}"), {
      ...this.scope(subscriptionId, resourceGroupName, serviceName),
      namedValueId,
    });
    const response = await this.send("PATCH", this.withApiVersion(url), {
      headers: { "If-Match": ifMatch },
      body,
    });
    if (response.status === 202) {
      return (await this.poll(response, poll)) as NamedValueContract;
    }
    if (response.status >= 200 && response.status < 300) {
      return response.body as NamedValueContract;
    }
    throw this.toError("PATCH", url, response);
  }

  /** `DELETE .../namedValues/{namedValueId}` - `NamedValue_Delete` (requires `If-Match`). */
  async delete(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    ifMatch: string,
    subscriptionId?: string
  ): Promise<void> {
    await this.request<void>("DELETE", this.namedValuesPath("/{namedValueId}"), {
      pathParams: { ...this.scope(subscriptionId, resourceGroupName, serviceName), namedValueId },
      query: { "api-version": this.apiVersion },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../namedValues/{namedValueId}/listValue` - `NamedValue_ListValue`. */
  listValue(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    subscriptionId?: string
  ): Promise<NamedValueSecretContract> {
    return this.request<NamedValueSecretContract>("POST", this.namedValuesPath("/{namedValueId}/listValue"), {
      pathParams: { ...this.scope(subscriptionId, resourceGroupName, serviceName), namedValueId },
      query: { "api-version": this.apiVersion },
    });
  }

  /**
   * `POST .../namedValues/{namedValueId}/refreshSecret` - `NamedValue_RefreshSecret`.
   * Long-running: a `202` answer is resolved by polling its `Location` header.
   */
  async refreshSecret(
    resourceGroupName: string,
    serviceName: string,
    namedValueId: string,
    subscriptionId?: string,
    poll: PollOptions = {}
  ): Promise<NamedValueContract> {
    const url = buildUrl(this.baseUrl, this.namedValuesPath("/{namedValueId}/refreshSecret"), {
      ...this.scope(subscriptionId, resourceGroupName, serviceName),
      namedValueId,
    });
    const response = await this.send("POST", this.withApiVersion(url));
    if (response.status === 202) {
      return (await this.poll(response, poll)) as NamedValueContract;
    }
    if (response.status >= 200 && response.status < 300) {
      return response.body as NamedValueContract;
    }
    throw this.toError("POST", url, response);
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: NAMED_VALUES_SEGMENT, operationId: "NamedValue_ListByService" },
  { method: "HEAD", path: `${NAMED_VALUES_SEGMENT}/{namedValueId}`, operationId: "NamedValue_GetEntityTag" },
  { method: "GET", path: `${NAMED_VALUES_SEGMENT}/{namedValueId}`, operationId: "NamedValue_Get" },
  { method: "PUT", path: `${NAMED_VALUES_SEGMENT}/{namedValueId}`, operationId: "NamedValue_CreateOrUpdate" },
  { method: "PATCH", path: `${NAMED_VALUES_SEGMENT}/{namedValueId}`, operationId: "NamedValue_Update" },
  { method: "DELETE", path: `${NAMED_VALUES_SEGMENT}/{namedValueId}`, operationId: "NamedValue_Delete" },
  {
    method: "POST",
    path: `${NAMED_VALUES_SEGMENT}/{namedValueId}/listValue`,
    operationId: "NamedValue_ListValue",
  },
  {
    method: "POST",
    path: `${NAMED_VALUES_SEGMENT}/{namedValueId}/refreshSecret`,
    operationId: "NamedValue_RefreshSecret",
  },
];
