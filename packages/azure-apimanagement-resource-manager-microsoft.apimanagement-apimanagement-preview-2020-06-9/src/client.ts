/**
 * Zero-dependency TypeScript SDK for the Azure API Management Email Template
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-9`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path of every email template operation. */
const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";

/** Base path plus the `{templateName}` segment. */
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{templateName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TEMPLATES_PATH, operationId: "EmailTemplate_ListByService" },
  { method: "HEAD", path: TEMPLATE_PATH, operationId: "EmailTemplate_GetEntityTag" },
  { method: "GET", path: TEMPLATE_PATH, operationId: "EmailTemplate_Get" },
  { method: "PUT", path: TEMPLATE_PATH, operationId: "EmailTemplate_CreateOrUpdate" },
  { method: "PATCH", path: TEMPLATE_PATH, operationId: "EmailTemplate_Update" },
  { method: "DELETE", path: TEMPLATE_PATH, operationId: "EmailTemplate_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameter object of an email template resource. */
export interface EmailTemplateProperties {
  readonly subject?: string;
  readonly title?: string;
  readonly description?: string;
  readonly body?: string;
  readonly isDefault?: boolean;
  readonly parameters?: readonly EmailTemplateParameter[];
}

/** One parameter accepted by an email template body. */
export interface EmailTemplateParameter {
  readonly name?: string;
  readonly title?: string;
  readonly description?: string;
}

/** Email template contract returned by the service. */
export interface EmailTemplateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: EmailTemplateProperties;
}

/** Paged collection returned by `EmailTemplate_ListByService`. */
export interface EmailTemplateCollection {
  readonly value?: readonly EmailTemplateContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Body accepted by create-or-update and update. */
export interface EmailTemplateUpdateParameters {
  readonly properties: {
    readonly subject: string;
    readonly title?: string;
    readonly description?: string;
    readonly body?: string;
    readonly parameters?: readonly EmailTemplateParameter[];
  };
}

/** Resource coordinates shared by every operation. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Resource coordinates of a single email template. */
export interface TemplateScope extends ServiceScope {
  readonly templateName: string;
}

/** Parameters of `EmailTemplate_ListByService`. */
export interface ListTemplatesParams extends ServiceScope {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly apiVersion?: string;
}

/** Parameters shared by the single-template operations. */
export interface TemplateParams extends TemplateScope {
  readonly apiVersion?: string;
}

/** Parameters of `EmailTemplate_CreateOrUpdate`. */
export interface CreateOrUpdateTemplateParams extends TemplateParams {
  readonly ifMatch?: string;
  readonly body: EmailTemplateUpdateParameters;
}

/** Parameters of `EmailTemplate_Update`. */
export interface UpdateTemplateParams extends TemplateParams {
  readonly ifMatch: string;
  readonly body: EmailTemplateUpdateParameters;
}

/** Parameters of `EmailTemplate_Delete`. */
export interface DeleteTemplateParams extends TemplateParams {
  readonly ifMatch: string;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface SendConfig {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management email template API.
 *
 * @example
 * const client = new ApiManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const templates = await client.listTemplates({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a path template, expanding placeholders and query values. */
  buildUrl(pathTemplate: string, pathParams: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(pathTemplate, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /templates` - list every email template of a service. */
  async listTemplates(params: ListTemplatesParams, options: RequestOptions = {}): Promise<EmailTemplateCollection> {
    return this.send<EmailTemplateCollection>({
      method: "GET",
      path: TEMPLATES_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      signal: options.signal,
    });
  }

  /** `HEAD /templates/{templateName}` - read the ETag of a template. */
  async getTemplateEntityTag(params: TemplateParams, options: RequestOptions = {}): Promise<string | undefined> {
    const response = await this.sendRaw({
      method: "HEAD",
      path: TEMPLATE_PATH,
      pathParams: this.templatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET /templates/{templateName}` - read one email template. */
  async getTemplate(params: TemplateParams, options: RequestOptions = {}): Promise<EmailTemplateContract> {
    return this.send<EmailTemplateContract>({
      method: "GET",
      path: TEMPLATE_PATH,
      pathParams: this.templatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
  }

  /** `PUT /templates/{templateName}` - create or update an email template. */
  async createOrUpdateTemplate(
    params: CreateOrUpdateTemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    return this.send<EmailTemplateContract>({
      method: "PUT",
      path: TEMPLATE_PATH,
      pathParams: this.templatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      headers: params.ifMatch ? { "If-Match": params.ifMatch } : undefined,
      signal: options.signal,
    });
  }

  /** `PATCH /templates/{templateName}` - update an email template. */
  async updateTemplate(params: UpdateTemplateParams, options: RequestOptions = {}): Promise<EmailTemplateContract> {
    return this.send<EmailTemplateContract>({
      method: "PATCH",
      path: TEMPLATE_PATH,
      pathParams: this.templatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `DELETE /templates/{templateName}` - reset a template to its default. */
  async deleteTemplate(params: DeleteTemplateParams, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>({
      method: "DELETE",
      path: TEMPLATE_PATH,
      pathParams: this.templatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  private templatePathParams(params: TemplateScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      templateName: params.templateName,
    };
  }

  private async send<T>(config: SendConfig): Promise<T> {
    const response = await this.sendRaw(config);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    return parsed as T;
  }

  private async sendRaw(config: SendConfig): Promise<Response> {
    const url = this.buildUrl(config.path, config.pathParams ?? {}, config.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (config.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: config.method,
          headers,
          body: config.body === undefined ? undefined : JSON.stringify(config.body),
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${config.method} ${url.pathname}`,
          response.status,
          parseBody(text, false)
        );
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
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${config.method} ${config.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
