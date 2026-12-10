/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Email Templates" API
 * (`apisguru-apis-azure.com-apimanagement-apimemailtemplates-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const TEMPLATES = `${SERVICE}/templates`;
const TEMPLATE = `${TEMPLATES}/{templateName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TEMPLATES, operationId: "EmailTemplate_ListByService" },
  { method: "DELETE", path: TEMPLATE, operationId: "EmailTemplate_Delete" },
  { method: "GET", path: TEMPLATE, operationId: "EmailTemplate_Get" },
  { method: "HEAD", path: TEMPLATE, operationId: "EmailTemplate_GetEntityTag" },
  { method: "PATCH", path: TEMPLATE, operationId: "EmailTemplate_Update" },
  { method: "PUT", path: TEMPLATE, operationId: "EmailTemplate_CreateOrUpdate" },
];

/** Every Email Template name identifier accepted by the service. */
export const EMAIL_TEMPLATE_NAMES = [
  "applicationApprovedNotificationMessage",
  "accountClosedDeveloper",
  "quotaLimitApproachingDeveloperNotificationMessage",
  "newDeveloperNotificationMessage",
  "emailChangeIdentityDefault",
  "inviteUserNotificationMessage",
  "newCommentNotificationMessage",
  "confirmSignUpIdentityDefault",
  "newIssueNotificationMessage",
  "purchaseDeveloperNotificationMessage",
  "passwordResetIdentityDefault",
  "passwordResetByAdminNotificationMessage",
  "rejectDeveloperNotificationMessage",
  "requestDeveloperNotificationMessage",
] as const;

/** Email Template name identifier. */
export type EmailTemplateName = (typeof EMAIL_TEMPLATE_NAMES)[number];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Email Template Parameter contract. */
export interface EmailTemplateParameterContract {
  readonly name?: string;
  readonly title?: string;
  readonly description?: string;
}

/** Email Template Contract properties. */
export interface EmailTemplateContractProperties {
  readonly subject?: string;
  readonly body?: string;
  readonly title?: string;
  readonly description?: string;
  readonly isDefault?: boolean;
  readonly parameters?: readonly EmailTemplateParameterContract[];
}

/** Email Template details. */
export interface EmailTemplateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: EmailTemplateContractProperties;
}

/** Paged email template list representation. */
export interface EmailTemplateCollection {
  readonly value?: readonly EmailTemplateContract[];
  readonly nextLink?: string;
}

/** Email Template Update Contract properties. */
export interface EmailTemplateUpdateParameterProperties {
  readonly subject?: string;
  readonly body?: string;
  readonly title?: string;
  readonly description?: string;
  readonly parameters?: readonly EmailTemplateParameterContract[];
}

/** Email Template update Parameters. */
export interface EmailTemplateUpdateParameters {
  readonly properties?: EmailTemplateUpdateParameterProperties;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters shared by every single-template call. */
export interface TemplateParams extends ServiceParams {
  readonly templateName: EmailTemplateName;
}

/** Parameters of the `EmailTemplate_ListByService` operation. */
export interface ListEmailTemplatesParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the conditional (`If-Match`) operations. */
export interface ConditionalTemplateParams extends TemplateParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
}

/** Parameters of the `EmailTemplate_Update` operation. */
export interface UpdateEmailTemplateParams extends ConditionalTemplateParams {
  readonly parameters: EmailTemplateUpdateParameters;
}

/** Parameters of the `EmailTemplate_CreateOrUpdate` operation. */
export interface CreateOrUpdateEmailTemplateParams extends TemplateParams {
  readonly parameters: EmailTemplateUpdateParameters;
  /** Optional ETag of the entity. */
  readonly ifMatch?: string;
}

/** Entity tag returned by `EmailTemplate_GetEntityTag`. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Raw HTTP result used internally and exposed for header-aware calls. */
export interface HttpResponse<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TEMPLATE_NAME_SET = new Set<string>(EMAIL_TEMPLATE_NAMES);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
}

function templateSegment(value: string): string {
  if (!TEMPLATE_NAME_SET.has(value)) {
    throw new Error(`Invalid templateName: ${value}`);
  }
  return segment(value, "templateName");
}

function intQuery(value: number, label: string, min: number): string {
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return String(value);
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

/**
 * Typed client for the Azure API Management Email Templates API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listEmailTemplates({ subscriptionId, resourceGroupName, serviceName });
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

  /** Concrete path of the templates collection for a service. */
  templatesPath(params: ServiceParams): string {
    return `${TEMPLATES}`
      .replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete path of a single email template. */
  templatePath(params: TemplateParams): string {
    return `${this.templatesPath(params)}/${templateSegment(params.templateName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates` */
  async listEmailTemplates(
    params: ListEmailTemplatesParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateCollection> {
    const res = await this.request<EmailTemplateCollection>("GET", this.templatesPath(params), options, {
      query: {
        $filter: params.filter,
        $top: params.top === undefined ? undefined : intQuery(params.top, "$top", 1),
        $skip: params.skip === undefined ? undefined : intQuery(params.skip, "$skip", 0),
      },
    });
    return res.data;
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}` */
  async deleteEmailTemplate(params: ConditionalTemplateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("DELETE", this.templatePath(params), options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}` */
  async getEmailTemplate(
    params: TemplateParams,
    options: RequestOptions = {}
  ): Promise<HttpResponse<EmailTemplateContract>> {
    const res = await this.request<EmailTemplateContract>("GET", this.templatePath(params), options);
    return { status: res.status, etag: res.etag, data: res.data };
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}` */
  async getEmailTemplateEntityTag(
    params: TemplateParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    const res = await this.request<undefined>("HEAD", this.templatePath(params), options);
    return { etag: res.etag };
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}` */
  async updateEmailTemplate(params: UpdateEmailTemplateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>("PATCH", this.templatePath(params), options, {
      headers: { "If-Match": params.ifMatch },
      body: params.parameters,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates/{templateName}` */
  async createOrUpdateEmailTemplate(
    params: CreateOrUpdateEmailTemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract | undefined> {
    const res = await this.request<EmailTemplateContract>("PUT", this.templatePath(params), options, {
      headers: params.ifMatch === undefined ? undefined : { "If-Match": params.ifMatch },
      body: params.parameters,
    });
    return res.data;
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    extras: { query?: Record<string, QueryValue>; headers?: Record<string, string>; body?: unknown } = {}
  ): Promise<HttpResponse<T>> {
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...(extras.query ?? {}),
    });
    const payload = extras.body === undefined ? undefined : JSON.stringify(extras.body);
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
        for (const [key, value] of Object.entries(extras.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
          return { status: response.status, etag: response.headers.get("ETag"), data: parsed as T };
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
