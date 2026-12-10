/**
 * Zero-dependency TypeScript SDK for the Azure Automation DSC Configuration
 * API (`apisguru-apis-azure.com-automation-dscconfiguration-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CONFIGURATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/configurations";
const CONFIGURATION_PATH = `${CONFIGURATIONS_PATH}/{configurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: CONFIGURATIONS_PATH,
    operationId: "DscConfiguration_ListByAutomationAccount",
  },
  { method: "DELETE", path: CONFIGURATION_PATH, operationId: "DscConfiguration_Delete" },
  { method: "GET", path: CONFIGURATION_PATH, operationId: "DscConfiguration_Get" },
  { method: "PATCH", path: CONFIGURATION_PATH, operationId: "DscConfiguration_Update" },
  { method: "PUT", path: CONFIGURATION_PATH, operationId: "DscConfiguration_CreateOrUpdate" },
  {
    method: "GET",
    path: `${CONFIGURATION_PATH}/content`,
    operationId: "DscConfiguration_GetContent",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Content hash of a configuration source. */
export interface ContentHash {
  readonly algorithm: string;
  readonly value: string;
}

/** Source of the configuration content. */
export interface ContentSource {
  readonly hash?: ContentHash;
  readonly type?: "embeddedContent" | "uri";
  readonly value?: string;
  readonly version?: string;
}

/** Definition of a configuration parameter. */
export interface DscConfigurationParameter {
  readonly defaultValue?: string;
  readonly isMandatory?: boolean;
  readonly position?: number;
  readonly type?: string;
}

/** Properties of a DSC configuration. */
export interface DscConfigurationProperties {
  readonly creationTime?: string;
  readonly description?: string;
  readonly jobCount?: number;
  readonly lastModifiedTime?: string;
  readonly logVerbose?: boolean;
  readonly nodeConfigurationCount?: number;
  readonly parameters?: Record<string, DscConfigurationParameter>;
  readonly provisioningState?: "Succeeded";
  readonly source?: ContentSource;
  readonly state?: "New" | "Edit" | "Published";
}

/** A DSC configuration resource. */
export interface DscConfiguration {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: DscConfigurationProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties supplied when creating or updating a configuration. */
export interface DscConfigurationCreateOrUpdateProperties {
  readonly description?: string;
  readonly logProgress?: boolean;
  readonly logVerbose?: boolean;
  readonly parameters?: Record<string, DscConfigurationParameter>;
  readonly source: ContentSource;
}

/** Body of `PUT .../configurations/{configurationName}`. */
export interface DscConfigurationCreateOrUpdateParameters {
  readonly location?: string;
  readonly name?: string;
  readonly properties: DscConfigurationCreateOrUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** Body of `PATCH .../configurations/{configurationName}`. */
export interface DscConfigurationUpdateParameters {
  readonly name?: string;
  readonly properties?: DscConfigurationCreateOrUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** Paged response of the list configuration operation. */
export interface DscConfigurationListResult {
  readonly nextLink?: string;
  readonly totalCount?: number;
  readonly value?: readonly DscConfiguration[];
}

/** Path segments identifying an automation account. */
export interface AccountParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly automationAccountName: string;
}

/** Path segments identifying a single configuration. */
export interface ConfigurationParams extends AccountParams {
  readonly configurationName: string;
}

/** Query parameters of the list configurations operation. */
export interface ListConfigurationsParams extends AccountParams {
  readonly filter?: string;
  readonly skip?: number;
  readonly top?: number;
  readonly inlinecount?: string;
  readonly apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token forwarded as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

/** Error thrown for non-2xx responses. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Automation DSC Configuration API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listConfigurations({
 *   subscriptionId: "subid",
 *   resourceGroupName: "rg",
 *   automationAccountName: "myAutomationAccount33",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** Render the configuration collection path for an automation account. */
  configurationsPath(params: AccountParams): string {
    return CONFIGURATIONS_PATH.replace("{subscriptionId}", encodeSegment(params.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(params.resourceGroupName))
      .replace("{automationAccountName}", encodeSegment(params.automationAccountName));
  }

  /** Render the single configuration path. */
  configurationPath(params: ConfigurationParams): string {
    return `${this.configurationsPath(params)}/${encodeSegment(params.configurationName)}`;
  }

  /** `GET .../configurations` — list configurations of an automation account. */
  async listConfigurations(
    params: ListConfigurationsParams,
    options: RequestOptions = {}
  ): Promise<DscConfigurationListResult> {
    return this.request<DscConfigurationListResult>(
      "GET",
      this.configurationsPath(params),
      {
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
        $filter: params.filter,
        $skip: params.skip,
        $top: params.top,
        $inlinecount: params.inlinecount,
      },
      undefined,
      options
    );
  }

  /** `DELETE .../configurations/{configurationName}` — delete a configuration. */
  async deleteConfiguration(
    params: ConfigurationParams & { readonly apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.configurationPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../configurations/{configurationName}` — retrieve a configuration. */
  async getConfiguration(
    params: ConfigurationParams & { readonly apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<DscConfiguration> {
    return this.request<DscConfiguration>(
      "GET",
      this.configurationPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PATCH .../configurations/{configurationName}` — update a configuration. */
  async updateConfiguration(
    params: ConfigurationParams & {
      readonly apiVersion?: string;
      readonly body: DscConfigurationUpdateParameters;
    },
    options: RequestOptions = {}
  ): Promise<DscConfiguration> {
    return this.request<DscConfiguration>(
      "PATCH",
      this.configurationPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `PUT .../configurations/{configurationName}` — create or update a configuration. */
  async createOrUpdateConfiguration(
    params: ConfigurationParams & {
      readonly apiVersion?: string;
      readonly body: DscConfigurationCreateOrUpdateParameters;
    },
    options: RequestOptions = {}
  ): Promise<DscConfiguration> {
    return this.request<DscConfiguration>(
      "PUT",
      this.configurationPath(params),
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options
    );
  }

  /** `GET .../configurations/{configurationName}/content` — retrieve the configuration script. */
  async getConfigurationContent(
    params: ConfigurationParams & { readonly apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<string> {
    const url = this.buildUrl(`${this.configurationPath(params)}/content`, {
      "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
    });
    const response = await this.send("GET", url, undefined, options);
    return response.text();
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, text);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const response = await this.send(method, url, body, options);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    return parseJson(text) as T;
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
