/**
 * Zero-dependency TypeScript SDK for the Azure API Management Email Templates
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-7`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/templates";
const TEMPLATE_PATH = `${TEMPLATES_PATH}/{templateName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TEMPLATES_PATH, operationId: "EmailTemplate_ListByService" },
  { method: "DELETE", path: TEMPLATE_PATH, operationId: "EmailTemplate_Delete" },
  { method: "GET", path: TEMPLATE_PATH, operationId: "EmailTemplate_Get" },
  { method: "HEAD", path: TEMPLATE_PATH, operationId: "EmailTemplate_GetEntityTag" },
  { method: "PATCH", path: TEMPLATE_PATH, operationId: "EmailTemplate_Update" },
  { method: "PUT", path: TEMPLATE_PATH, operationId: "EmailTemplate_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

function defaultFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  return globalThis.fetch(input, init);
}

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

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Template name identifiers defined by the service. */
export type TemplateName =
  | "applicationApprovedNotificationMessage"
  | "accountClosedDeveloper"
  | "quotaLimitApproachingDeveloperNotificationMessage"
  | "newDeveloperNotificationMessage"
  | "emailChangeIdentityDefault"
  | "inviteUserNotificationMessage"
  | "newCommentNotificationMessage"
  | "confirmSignUpIdentityDefault"
  | "newIssueNotificationMessage"
  | "purchaseDeveloperNotificationMessage"
  | "passwordResetIdentityDefault"
  | "passwordResetByAdminNotificationMessage"
  | "rejectDeveloperNotificationMessage"
  | "requestDeveloperNotificationMessage";

/** Shared path parameters of every email template operation. */
export interface EmailTemplateScopeParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.emailTemplateListByService}. */
export interface ListByServiceParams extends EmailTemplateScopeParams {
  /** OData filter expression supported by the service. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters identifying a single email template. */
export interface TemplateParams extends EmailTemplateScopeParams {
  /** Email Template Name Identifier. */
  templateName: TemplateName | string;
}

/** Parameters accepted by {@link OrchidClient.emailTemplateDelete}. */
export interface DeleteParams extends TemplateParams {
  /** ETag of the Entity, or `*` for an unconditional update. */
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.emailTemplateUpdate}. */
export interface UpdateParams extends TemplateParams {
  /** ETag of the Entity, or `*` for an unconditional update. */
  ifMatch: string;
  /** Update parameters. */
  body: EmailTemplateUpdateParameters;
}

/** Parameters accepted by {@link OrchidClient.emailTemplateCreateOrUpdate}. */
export interface CreateOrUpdateParams extends TemplateParams {
  /** Email Template update parameters. */
  body: EmailTemplateUpdateParameters;
  /** ETag of the Entity, required when updating an entity. */
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2019-12-01-preview`). */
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
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
}

interface Payload {
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function parseJson(text: string): unknown {
  return text.length === 0 ? undefined : JSON.parse(text);
}

/**
 * Typed client for the Azure API Management Email Templates API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.emailTemplateListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? defaultFetch;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /**
   * `GET .../templates` (`EmailTemplate_ListByService`) — lists a collection of
   * properties defined within a service instance.
   */
  async emailTemplateListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateCollection> {
    const path = this.resolvePath(TEMPLATES_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const raw = await this.send(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
    return this.decode<EmailTemplateCollection>(raw, "GET", path);
  }

  /**
   * `DELETE .../templates/{templateName}` (`EmailTemplate_Delete`) — resets the
   * email template to the default template provided by the service instance.
   */
  async emailTemplateDelete(params: DeleteParams, options: RequestOptions = {}): Promise<number> {
    const path = this.templatePath(params);
    const raw = await this.send(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { headers: { "If-Match": params.ifMatch } },
      options
    );
    return raw.status;
  }

  /**
   * `GET .../templates/{templateName}` (`EmailTemplate_Get`) — gets the details
   * of the email template specified by its identifier.
   */
  async emailTemplateGet(
    params: TemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const path = this.templatePath(params);
    const raw = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return this.decode<EmailTemplateContract>(raw, "GET", path);
  }

  /**
   * `HEAD .../templates/{templateName}` (`EmailTemplate_GetEntityTag`) — returns
   * the `ETag` of the email template, or `undefined` when absent.
   */
  async emailTemplateGetEntityTag(
    params: TemplateParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const path = this.templatePath(params);
    const raw = await this.send(
      "HEAD",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return raw.headers.get("ETag") ?? undefined;
  }

  /**
   * `PATCH .../templates/{templateName}` (`EmailTemplate_Update`) — updates the
   * specific email template.
   */
  async emailTemplateUpdate(params: UpdateParams, options: RequestOptions = {}): Promise<number> {
    const path = this.templatePath(params);
    const raw = await this.send(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body: params.body, headers: { "If-Match": params.ifMatch } },
      options
    );
    return raw.status;
  }

  /**
   * `PUT .../templates/{templateName}` (`EmailTemplate_CreateOrUpdate`) —
   * updates an email template, creating it when it does not exist.
   */
  async emailTemplateCreateOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const path = this.templatePath(params);
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const raw = await this.send(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      { body: params.body, headers },
      options
    );
    return this.decode<EmailTemplateContract>(raw, "PUT", path);
  }

  private templatePath(params: TemplateParams): string {
    return this.resolvePath(TEMPLATE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      templateName: params.templateName,
    });
  }

  private decode<T>(raw: RawResponse, method: string, path: string): T {
    if (!raw.ok) {
      throw new ApiError(`HTTP ${raw.status} for ${method} ${path}`, raw.status, this.errorBody(raw.text));
    }
    try {
      return parseJson(raw.text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", raw.status, raw.text);
    }
  }

  private errorBody(text: string): unknown {
    try {
      return parseJson(text);
    } catch {
      return text;
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    payload: Payload | undefined,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(payload?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload?.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
        };

        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          this.errorBody(text)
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
