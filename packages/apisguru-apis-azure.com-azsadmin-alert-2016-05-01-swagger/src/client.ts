/**
 * Zero-dependency TypeScript SDK for the Azure Stack Infrastructure Insights
 * Alert management API
 * (`apisguru-apis-azure.com-azsadmin-alert-2016-05-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ALERTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts";

const ALERT_ITEM = `${ALERTS_BASE}/{alertName}`;

/** 100% of the operations defined in the Alert OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ALERTS_BASE, operationId: "Alerts_List" },
  { method: "GET", path: ALERT_ITEM, operationId: "Alerts_Get" },
  { method: "PUT", path: ALERT_ITEM, operationId: "Alerts_Close" },
  { method: "POST", path: `${ALERT_ITEM}/repair`, operationId: "Alerts_Repair" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Dictionary of string key-value pairs used by alert payloads. */
export type StringDictionary = Record<string, string>;

/** This object represents an alert resource. */
export interface Alert {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AlertModel;
  readonly tags?: StringDictionary;
  readonly type?: string;
}

/** Contains alert data. */
export interface AlertModel {
  readonly alertId?: string;
  readonly alertProperties?: StringDictionary;
  readonly closedByUserAlias?: string;
  readonly closedTimestamp?: string;
  readonly createdTimestamp?: string;
  readonly description?: readonly StringDictionary[];
  readonly faultId?: string;
  readonly faultTypeId?: string;
  readonly hasValidRemediationAction?: boolean;
  readonly impactedResourceDisplayName?: string;
  readonly impactedResourceId?: string;
  readonly lastUpdatedTimestamp?: string;
  readonly remediation?: readonly StringDictionary[];
  readonly resourceProviderRegistrationId?: string;
  readonly resourceRegistrationId?: string;
  readonly severity?: string;
  readonly state?: string;
  readonly title?: string;
}

/** A pageable list of alerts. */
export interface AlertList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** Constructor options for {@link AlertClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-05-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Parameters identifying one alert inside a region. */
export interface AlertRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly location: string;
  readonly alertName: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Stack Infrastructure Insights Alert API.
 *
 * @example
 * const client = new AlertClient({ token: process.env.AZURE_TOKEN });
 * const alerts = await client.listAlerts({ subscriptionId, resourceGroupName, location });
 */
export class AlertClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../alerts` - returns the list of all alerts in a given region. */
  async listAlerts(
    params: { subscriptionId: string; resourceGroupName: string; location: string; filter?: string },
    options: RequestOptions = {}
  ): Promise<AlertList> {
    const path = fillPath(ALERTS_BASE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      location: params.location,
    });
    return this.send<AlertList>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../alerts/{alertName}` - returns the requested alert. */
  async getAlert(ref: AlertRef, options: RequestOptions = {}): Promise<Alert> {
    const path = this.alertPath(ref);
    return this.send<Alert>("GET", path, { signal: options.signal });
  }

  /** `PUT .../alerts/{alertName}` - closes the given alert. */
  async closeAlert(ref: AlertRef, body: Alert, user: string, options: RequestOptions = {}): Promise<Alert> {
    const path = this.alertPath(ref);
    return this.send<Alert>("PUT", path, {
      query: { user },
      body,
      signal: options.signal,
    });
  }

  /** `POST .../alerts/{alertName}/repair` - repairs an alert (long running). */
  async repairAlert(ref: AlertRef, options: RequestOptions = {}): Promise<void> {
    const path = `${this.alertPath(ref)}/repair`;
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private alertPath(ref: AlertRef): string {
    return fillPath(ALERT_ITEM, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      location: ref.location,
      alertName: ref.alertName,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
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

/** Convenience factory mirroring `new AlertClient(options)`. */
export function createClient(options: ClientOptions = {}): AlertClient {
  return new AlertClient(options);
}
