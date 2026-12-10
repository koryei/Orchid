/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights workbook
 * template API (`apisguru-apis-azure.com-applicationinsights-workbooktemplates_api-2019-10-17-preview-swagg`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates";
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{resourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TEMPLATES_PATH, operationId: "WorkbookTemplates_ListByResourceGroup" },
  { method: "DELETE", path: TEMPLATE_PATH, operationId: "WorkbookTemplates_Delete" },
  { method: "GET", path: TEMPLATE_PATH, operationId: "WorkbookTemplates_Get" },
  { method: "PATCH", path: TEMPLATE_PATH, operationId: "WorkbookTemplates_Update" },
  { method: "PUT", path: TEMPLATE_PATH, operationId: "WorkbookTemplates_CreateOrUpdate" },
];

/** The only API version this SDK speaks by default. */
export const DEFAULT_API_VERSION = "2019-10-17-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Gallery information for a workbook template. */
export interface WorkbookTemplateGallery {
  readonly category?: string;
  readonly name?: string;
  readonly order?: number;
  readonly resourceType?: string;
  readonly type?: string;
}

/** Localized template data and gallery information. */
export interface WorkbookTemplateLocalizedGallery {
  readonly galleries?: readonly WorkbookTemplateGallery[];
  readonly templateData?: Record<string, unknown>;
}

/** Properties that contain a workbook template. */
export interface WorkbookTemplateProperties {
  readonly author?: string;
  readonly galleries: readonly WorkbookTemplateGallery[];
  readonly localized?: Record<string, readonly WorkbookTemplateLocalizedGallery[]>;
  readonly priority?: number;
  readonly templateData: Record<string, unknown>;
}

/** An Azure resource object carrying the workbook template payload. */
export interface WorkbookTemplateResource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** An Application Insights workbook template definition. */
export interface WorkbookTemplate extends WorkbookTemplateResource {
  readonly properties?: WorkbookTemplateProperties;
}

/** The parameters accepted when patching an existing workbook template. */
export interface WorkbookTemplateUpdateParameters {
  readonly properties?: WorkbookTemplateProperties;
  readonly tags?: Record<string, string>;
}

/** Workbook template list result. */
export interface WorkbookTemplatesListResult {
  readonly value?: readonly WorkbookTemplate[];
}

/** Property level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error message body indicating why an operation failed. */
export interface WorkbookError {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-10-17-preview`). */
  apiVersion?: string;
  /** Optional bearer token sent as the `Authorization` header. */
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
  signal?: AbortSignal;
}

/** Path parameters shared by every workbook template operation. */
export interface ScopeParams {
  /** The ID of the target subscription. */
  subscriptionId: string;
  /** The name of the resource group (case insensitive). */
  resourceGroupName: string;
  /** Overrides the client level `api-version`. */
  apiVersion?: string;
}

/** Path parameters for operations addressing a single workbook template. */
export interface TemplateParams extends ScopeParams {
  /** The name of the Application Insights component resource. */
  resourceName: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/\.\.|[/\\]|%2e/i.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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
 * Typed client for the Azure Application Insights workbook template API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const list = await client.listByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `GET /subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooktemplates` */
  async listByResourceGroup(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<WorkbookTemplatesListResult> {
    return this.request<WorkbookTemplatesListResult>(
      "GET",
      TEMPLATES_PATH,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /.../workbooktemplates/{resourceName}` */
  async get(params: TemplateParams, options: RequestOptions = {}): Promise<WorkbookTemplate> {
    return this.request<WorkbookTemplate>(
      "GET",
      TEMPLATE_PATH,
      this.templatePathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /.../workbooktemplates/{resourceName}` */
  async createOrUpdate(
    params: TemplateParams & { body: WorkbookTemplate },
    options: RequestOptions = {}
  ): Promise<WorkbookTemplate> {
    return this.request<WorkbookTemplate>(
      "PUT",
      TEMPLATE_PATH,
      this.templatePathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH /.../workbooktemplates/{resourceName}` */
  async update(
    params: TemplateParams & { body: WorkbookTemplateUpdateParameters },
    options: RequestOptions = {}
  ): Promise<WorkbookTemplate> {
    return this.request<WorkbookTemplate>(
      "PATCH",
      TEMPLATE_PATH,
      this.templatePathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE /.../workbooktemplates/{resourceName}` */
  async delete(params: TemplateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      TEMPLATE_PATH,
      this.templatePathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private templatePathParams(params: TemplateParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      resourceName: params.resourceName,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
