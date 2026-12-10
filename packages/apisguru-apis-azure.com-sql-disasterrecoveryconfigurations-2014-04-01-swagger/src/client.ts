/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database disaster recovery
 * configuration management API
 * (`apisguru-apis-azure.com-sql-disasterrecoveryconfigurations-2014-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONFIGURATION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/disasterRecoveryConfiguration";
const CONFIGURATION_ITEM_PATH = `${CONFIGURATION_PATH}/{disasterRecoveryConfigurationName}`;

/** 100% of the operations defined in the disaster recovery configuration document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CONFIGURATION_PATH, operationId: "DisasterRecoveryConfigurations_List" },
  { method: "DELETE", path: CONFIGURATION_ITEM_PATH, operationId: "DisasterRecoveryConfigurations_Delete" },
  { method: "GET", path: CONFIGURATION_ITEM_PATH, operationId: "DisasterRecoveryConfigurations_Get" },
  { method: "PUT", path: CONFIGURATION_ITEM_PATH, operationId: "DisasterRecoveryConfigurations_CreateOrUpdate" },
  { method: "POST", path: `${CONFIGURATION_ITEM_PATH}/failover`, operationId: "DisasterRecoveryConfigurations_Failover" },
  {
    method: "POST",
    path: `${CONFIGURATION_ITEM_PATH}/forceFailoverAllowDataLoss`,
    operationId: "DisasterRecoveryConfigurations_FailoverAllowDataLoss",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every disaster recovery configuration payload. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Automatic failover switch. */
export type DisasterRecoveryConfigurationAutoFailover = "Off" | "On";

/** Failover aggressiveness. */
export type DisasterRecoveryConfigurationFailoverPolicy = "Manual" | "Automatic";

/** Role of the current server in the configuration. */
export type DisasterRecoveryConfigurationRole = "None" | "Primary" | "Secondary";

/** Lifecycle status of the configuration. */
export type DisasterRecoveryConfigurationStatus = "Creating" | "Ready" | "FailingOver" | "Dropping";

/** Properties of a disaster recovery configuration. */
export interface DisasterRecoveryConfigurationProperties {
  readonly autoFailover: DisasterRecoveryConfigurationAutoFailover;
  readonly failoverPolicy: DisasterRecoveryConfigurationFailoverPolicy;
  readonly partnerServerId: string;
  readonly logicalServerName?: string;
  readonly partnerLogicalServerName?: string;
  readonly role?: DisasterRecoveryConfigurationRole;
  readonly status?: DisasterRecoveryConfigurationStatus;
}

/** Represents a disaster recovery configuration. */
export interface DisasterRecoveryConfiguration extends ArmResource {
  readonly location?: string;
  readonly properties: DisasterRecoveryConfigurationProperties;
}

/** Represents the response to a List disaster recovery configuration request. */
export interface DisasterRecoveryConfigurationListResult {
  readonly value?: readonly DisasterRecoveryConfiguration[];
}

/** Constructor options for {@link DisasterRecoveryConfigurationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2014-04-01`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2014-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters shared by every operation of this API. */
export interface ConfigurationScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Path parameters addressing a single disaster recovery configuration. */
export interface ConfigurationRef extends ConfigurationScope {
  readonly disasterRecoveryConfigurationName: string;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure SQL disaster recovery configuration API.
 *
 * @example
 * const client = new DisasterRecoveryConfigurationsClient({ token });
 * const list = await client.list({ subscriptionId, resourceGroupName, serverName });
 */
export class DisasterRecoveryConfigurationsClient {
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../disasterRecoveryConfiguration` - lists a server's disaster recovery configuration. */
  async list(scope: ConfigurationScope, options: RequestOptions = {}): Promise<DisasterRecoveryConfigurationListResult> {
    const path = fillPath(CONFIGURATION_PATH, { ...scope });
    return this.send<DisasterRecoveryConfigurationListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../disasterRecoveryConfiguration/{name}` - deletes a disaster recovery configuration. */
  async delete(ref: ConfigurationRef, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(CONFIGURATION_ITEM_PATH, { ...ref });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../disasterRecoveryConfiguration/{name}` - gets a disaster recovery configuration. */
  async get(ref: ConfigurationRef, options: RequestOptions = {}): Promise<DisasterRecoveryConfiguration> {
    const path = fillPath(CONFIGURATION_ITEM_PATH, { ...ref });
    return this.send<DisasterRecoveryConfiguration>("GET", path, { signal: options.signal });
  }

  /** `PUT .../disasterRecoveryConfiguration/{name}` - creates or updates a configuration. */
  async createOrUpdate(
    ref: ConfigurationRef,
    body: DisasterRecoveryConfiguration,
    options: RequestOptions = {}
  ): Promise<DisasterRecoveryConfiguration> {
    const path = fillPath(CONFIGURATION_ITEM_PATH, { ...ref });
    return this.send<DisasterRecoveryConfiguration>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../disasterRecoveryConfiguration/{name}/failover` - fails over to this server. */
  async failover(ref: ConfigurationRef, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(`${CONFIGURATION_ITEM_PATH}/failover`, { ...ref });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../disasterRecoveryConfiguration/{name}/forceFailoverAllowDataLoss` - fails over allowing data loss. */
  async failoverAllowDataLoss(ref: ConfigurationRef, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(`${CONFIGURATION_ITEM_PATH}/forceFailoverAllowDataLoss`, { ...ref });
    await this.sendRaw("POST", path, { signal: options.signal });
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
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new DisasterRecoveryConfigurationsClient(options)`. */
export function createClient(options: ClientOptions = {}): DisasterRecoveryConfigurationsClient {
  return new DisasterRecoveryConfigurationsClient(options);
}
