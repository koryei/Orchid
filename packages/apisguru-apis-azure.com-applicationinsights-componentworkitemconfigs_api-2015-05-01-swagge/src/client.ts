/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights
 * component work item configurations API
 * (`apisguru-apis-azure.com-applicationinsights-componentworkitemconfigs_api-2015-05-01-swagge`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path shared by every operation of this API. */
const COMPONENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}";

/** Base path of the work item configuration collection. */
const CONFIGS_PATH = `${COMPONENT_PATH}/WorkItemConfigs`;

/** Base path of one work item configuration. */
const CONFIG_PATH = `${CONFIGS_PATH}/{workItemConfigId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${COMPONENT_PATH}/DefaultWorkItemConfig`,
    operationId: "WorkItemConfigurations_GetDefault",
  },
  {
    method: "GET",
    path: CONFIGS_PATH,
    operationId: "WorkItemConfigurations_List",
  },
  {
    method: "POST",
    path: CONFIGS_PATH,
    operationId: "WorkItemConfigurations_Create",
  },
  {
    method: "DELETE",
    path: CONFIG_PATH,
    operationId: "WorkItemConfigurations_Delete",
  },
  {
    method: "GET",
    path: CONFIG_PATH,
    operationId: "WorkItemConfigurations_GetItem",
  },
  {
    method: "PATCH",
    path: CONFIG_PATH,
    operationId: "WorkItemConfigurations_UpdateItem",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Work item configuration associated with an Application Insights resource. */
export interface WorkItemConfiguration {
  readonly ConfigDisplayName?: string;
  readonly ConfigProperties?: string;
  readonly ConnectorId?: string;
  readonly Id?: string;
  readonly IsDefault?: boolean;
}

/** Inner error detail. */
export interface InnerError {
  readonly diagnosticcontext?: string;
  readonly time?: string;
}

/** Error associated with trying to get work item configuration or configurations. */
export interface WorkItemConfigurationError {
  readonly code?: string;
  readonly innererror?: InnerError;
  readonly message?: string;
}

/** Work item configuration list result. */
export interface WorkItemConfigurationsListResult {
  readonly value?: readonly WorkItemConfiguration[];
}

/** Work item configuration creation payload. */
export interface WorkItemCreateConfiguration {
  readonly ConnectorDataConfiguration?: string;
  readonly ConnectorId?: string;
  readonly ValidateOnly?: boolean;
  readonly WorkItemProperties?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one Application Insights component. */
export interface ComponentParams {
  readonly resourceGroupName: string;
  readonly resourceName: string;
}

/** Parameters identifying one work item configuration of a component. */
export interface WorkItemConfigParams extends ComponentParams {
  readonly workItemConfigId: string;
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
const DEFAULT_API_VERSION = "2015-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Application Insights work item configurations API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const configs = await client.listWorkItemConfigs({ resourceGroupName, resourceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../DefaultWorkItemConfig` — default work item configuration of the application. */
  async getDefaultWorkItemConfig(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<WorkItemConfiguration> {
    return this.request<WorkItemConfiguration>(
      "GET",
      `${COMPONENT_PATH}/DefaultWorkItemConfig`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../WorkItemConfigs` — list work item configurations of the application. */
  async listWorkItemConfigs(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<WorkItemConfigurationsListResult> {
    return this.request<WorkItemConfigurationsListResult>("GET", CONFIGS_PATH, { ...params }, undefined, options);
  }

  /** `POST .../WorkItemConfigs` — create a work item configuration. */
  async createWorkItemConfig(
    params: ComponentParams,
    body: WorkItemCreateConfiguration,
    options: RequestOptions = {}
  ): Promise<WorkItemConfiguration> {
    return this.request<WorkItemConfiguration>("POST", CONFIGS_PATH, { ...params }, body, options);
  }

  /** `DELETE .../WorkItemConfigs/{workItemConfigId}` — delete a work item configuration. */
  async deleteWorkItemConfig(params: WorkItemConfigParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CONFIG_PATH, { ...params }, undefined, options);
  }

  /** `GET .../WorkItemConfigs/{workItemConfigId}` — get one work item configuration. */
  async getWorkItemConfig(
    params: WorkItemConfigParams,
    options: RequestOptions = {}
  ): Promise<WorkItemConfiguration> {
    return this.request<WorkItemConfiguration>("GET", CONFIG_PATH, { ...params }, undefined, options);
  }

  /** `PATCH .../WorkItemConfigs/{workItemConfigId}` — update a work item configuration. */
  async updateWorkItemConfig(
    params: WorkItemConfigParams,
    body: WorkItemCreateConfiguration,
    options: RequestOptions = {}
  ): Promise<WorkItemConfiguration> {
    return this.request<WorkItemConfiguration>("PATCH", CONFIG_PATH, { ...params }, body, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
