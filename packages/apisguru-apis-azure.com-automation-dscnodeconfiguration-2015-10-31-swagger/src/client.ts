/**
 * Zero-dependency TypeScript SDK for the Azure Automation DSC node configuration
 * management API (`apisguru-apis-azure.com-automation-dscnodeconfiguration-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NODE_CONFIGURATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodeConfigurations";
const NODE_CONFIGURATION_PATH = `${NODE_CONFIGURATIONS_PATH}/{nodeConfigurationName}`;

/** 100% of the operations defined in the DSC node configuration OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: NODE_CONFIGURATIONS_PATH, operationId: "DscNodeConfiguration_ListByAutomationAccount" },
  { method: "DELETE", path: NODE_CONFIGURATION_PATH, operationId: "DscNodeConfiguration_Delete" },
  { method: "GET", path: NODE_CONFIGURATION_PATH, operationId: "DscNodeConfiguration_Get" },
  { method: "PUT", path: NODE_CONFIGURATION_PATH, operationId: "DscNodeConfiguration_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Content hash of a node configuration source. */
export interface ContentHash {
  readonly algorithm?: string;
  readonly value?: string;
}

/** Source of the node configuration content. */
export interface ContentSource {
  readonly hash?: ContentHash;
  readonly type?: "embeddedContent" | "uri" | string;
  readonly value?: string;
  readonly version?: string;
}

/** Dsc configuration associated with a node configuration. */
export interface DscConfigurationAssociationProperty {
  readonly name?: string;
}

/** Definition of a dsc node configuration. */
export interface DscNodeConfiguration {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly configuration?: DscConfigurationAssociationProperty;
  readonly creationTime?: string;
  readonly lastModifiedTime?: string;
}

/** Parameters supplied to the create or update node configuration operation. */
export interface DscNodeConfigurationCreateOrUpdateParameters {
  readonly configuration: DscConfigurationAssociationProperty;
  readonly incrementNodeConfigurationBuild?: boolean;
  readonly name: string;
  readonly source: ContentSource;
}

/** The response model for the list node configuration operation. */
export interface DscNodeConfigurationListResult {
  readonly nextLink?: string;
  readonly value?: readonly DscNodeConfiguration[];
}

/** Constructor options for {@link DscNodeConfigurationClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-10-31`. */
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

/** Filtering options for the list operation. */
export interface ListOptions {
  readonly filter?: string;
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
const DEFAULT_API_VERSION = "2015-10-31";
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
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Automation DSC node configuration API.
 *
 * @example
 * const client = new DscNodeConfigurationClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listByAutomationAccount(subscriptionId, "rg", "account");
 */
export class DscNodeConfigurationClient {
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

  /** `GET .../nodeConfigurations` - retrieve a list of dsc node configurations. */
  async listByAutomationAccount(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    params: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<DscNodeConfigurationListResult> {
    const path = fillPath(NODE_CONFIGURATIONS_PATH, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
    });
    return this.send<DscNodeConfigurationListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../nodeConfigurations/{nodeConfigurationName}` - delete a dsc node configuration. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    nodeConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(NODE_CONFIGURATION_PATH, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
      nodeConfigurationName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../nodeConfigurations/{nodeConfigurationName}` - retrieve one dsc node configuration. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    nodeConfigurationName: string,
    options: RequestOptions = {}
  ): Promise<DscNodeConfiguration> {
    const path = fillPath(NODE_CONFIGURATION_PATH, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
      nodeConfigurationName,
    });
    return this.send<DscNodeConfiguration>("GET", path, { signal: options.signal });
  }

  /** `PUT .../nodeConfigurations/{nodeConfigurationName}` - create or update a node configuration. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    automationAccountName: string,
    nodeConfigurationName: string,
    body: DscNodeConfigurationCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<DscNodeConfiguration> {
    const path = fillPath(NODE_CONFIGURATION_PATH, {
      subscriptionId,
      resourceGroupName,
      automationAccountName,
      nodeConfigurationName,
    });
    return this.send<DscNodeConfiguration>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new DscNodeConfigurationClient(options)`. */
export function createClient(options: ClientOptions = {}): DscNodeConfigurationClient {
  return new DscNodeConfigurationClient(options);
}
