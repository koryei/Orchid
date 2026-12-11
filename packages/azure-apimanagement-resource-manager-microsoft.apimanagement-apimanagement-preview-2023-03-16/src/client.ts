/**
 * Zero-dependency TypeScript SDK for the Azure API Management Email Template
 * API (`2023-03-01-preview`).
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

/** A single placeholder of an email template. */
export interface EmailTemplateParameter {
  readonly name?: string;
  readonly title?: string;
  readonly description?: string;
}

/** Editable payload of an email template. */
export interface EmailTemplateProperties {
  readonly subject?: string;
  readonly title?: string;
  readonly description?: string;
  readonly body?: string;
  readonly parameters?: readonly EmailTemplateParameter[];
}

/** Email template resource as returned by the service. */
export interface EmailTemplateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: EmailTemplateProperties;
}

/** Paged collection of email templates. */
export interface EmailTemplateCollection {
  readonly value?: readonly EmailTemplateContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Request payload for create-or-update and update operations. */
export interface EmailTemplateUpdateParameters {
  readonly properties?: EmailTemplateProperties;
}

/** Composite identifier of an API Management service instance. */
export interface TemplateScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters of `EmailTemplate_ListByService`. */
export interface ListTemplatesParams extends TemplateScope {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters addressing one email template. */
export interface TemplateParams extends TemplateScope {
  readonly templateName: string;
}

/** Parameters of `EmailTemplate_CreateOrUpdate`. */
export interface CreateOrUpdateTemplateParams extends TemplateParams {
  readonly body: EmailTemplateUpdateParameters;
  readonly ifMatch?: string;
}

/** Parameters of `EmailTemplate_Update`. */
export interface UpdateTemplateParams extends TemplateParams {
  readonly body: EmailTemplateUpdateParameters;
  readonly ifMatch: string;
}

/** Parameters of `EmailTemplate_Delete`. */
export interface DeleteTemplateParams extends TemplateParams {
  readonly ifMatch: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Entity tag captured from a `HEAD` request. */
export interface EntityTagResult {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${name}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter (traversal blocked): ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizePathValue(key, value);
  });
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
 * Typed client for the Azure API Management Email Template API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer ..." } });
 * const templates = await client.listEmailTemplates({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path. */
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

  /** `GET /templates` — list every email template of a service instance. */
  async listEmailTemplates(
    params: ListTemplatesParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateCollection> {
    const path = fillPath(TEMPLATES_PATH, scopeValues(params));
    return this.request<EmailTemplateCollection>(
      "GET",
      path,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `HEAD /templates/{templateName}` — read the current entity tag. */
  async getEmailTemplateEntityTag(
    params: TemplateParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const path = fillPath(TEMPLATE_PATH, templateValues(params));
    const response = await this.send("HEAD", path, { "api-version": this.apiVersion }, undefined, options);
    return { etag: response.headers.get("ETag") ?? response.headers.get("etag") };
  }

  /** `GET /templates/{templateName}` — read a single email template. */
  async getEmailTemplate(
    params: TemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const path = fillPath(TEMPLATE_PATH, templateValues(params));
    return this.request<EmailTemplateContract>(
      "GET",
      path,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /templates/{templateName}` — create or replace an email template. */
  async createOrUpdateEmailTemplate(
    params: CreateOrUpdateTemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const path = fillPath(TEMPLATE_PATH, templateValues(params));
    return this.request<EmailTemplateContract>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH /templates/{templateName}` — partially update an email template. */
  async updateEmailTemplate(
    params: UpdateTemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const path = fillPath(TEMPLATE_PATH, templateValues(params));
    return this.request<EmailTemplateContract>(
      "PATCH",
      path,
      { "api-version": this.apiVersion },
      params.body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE /templates/{templateName}` — reset the template to its default. */
  async deleteEmailTemplate(params: DeleteTemplateParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(TEMPLATE_PATH, templateValues(params));
    await this.request<undefined>("DELETE", path, { "api-version": this.apiVersion }, undefined, options, {
      "If-Match": params.ifMatch,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Readonly<Record<string, string>> = {}
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options, extraHeaders);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Readonly<Record<string, string>> = {}
  ): Promise<Response> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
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
        const parsed = parseBody(text, false);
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

function scopeValues(scope: TemplateScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function templateValues(params: TemplateParams): Record<string, string> {
  return { ...scopeValues(params), templateName: params.templateName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
