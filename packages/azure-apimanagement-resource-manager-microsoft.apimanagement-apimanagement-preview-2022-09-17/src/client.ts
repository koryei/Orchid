/**
 * Zero-dependency TypeScript SDK for the Azure API Management Email
 * Template resource manager API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-17`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TEMPLATE_PATH = `${SERVICE_PATH}/templates`;
const TEMPLATE_ITEM_PATH = `${TEMPLATE_PATH}/{templateName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TEMPLATE_PATH, operationId: "EmailTemplate_ListByService" },
  { method: "HEAD", path: TEMPLATE_ITEM_PATH, operationId: "EmailTemplate_GetEntityTag" },
  { method: "GET", path: TEMPLATE_ITEM_PATH, operationId: "EmailTemplate_Get" },
  { method: "PUT", path: TEMPLATE_ITEM_PATH, operationId: "EmailTemplate_CreateOrUpdate" },
  { method: "PATCH", path: TEMPLATE_ITEM_PATH, operationId: "EmailTemplate_Update" },
  { method: "DELETE", path: TEMPLATE_ITEM_PATH, operationId: "EmailTemplate_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single parameter of an email template. */
export interface EmailTemplateParameter {
  readonly name?: string;
  readonly title?: string;
  readonly description?: string;
}

/** Editable properties of an email template. */
export interface EmailTemplateProperties {
  readonly subject?: string;
  readonly body?: string;
  readonly title?: string;
  readonly description?: string;
  readonly isDefault?: boolean;
  readonly parameters?: readonly EmailTemplateParameter[];
}

/** Email template contract returned by the service. */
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

/** Body accepted by create-or-update and update operations. */
export interface EmailTemplateUpdateParameters {
  readonly properties?: EmailTemplateProperties;
}

/** Identifies the API Management service and email template. */
export interface TemplateTarget {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly templateName: string;
}

/** Identifies the API Management service. */
export interface ServiceTarget {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** OData-style filters for the list operation. */
export interface ListTemplatesParams extends ServiceTarget {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version query value, defaults to `2022-09-01-preview`. */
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
  /** `If-Match` value; `*` is accepted by the service for unconditional writes. */
  readonly ifMatch?: string;
}

/** Low-level response envelope returned by {@link OrchidClient.requestDetailed}. */
export interface DetailedResponse<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly body: T;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestInit2 {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Azure API Management Email Template API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const templates = await client.listByService({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
  buildUrl(template: string, pathParams: Readonly<Record<string, string>> = {}, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(template, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /templates` — list every email template of the service. */
  async listByService(params: ListTemplatesParams, options: RequestOptions = {}): Promise<EmailTemplateCollection> {
    const response = await this.requestDetailed<EmailTemplateCollection>(
      "GET",
      TEMPLATE_PATH,
      {
        pathParams: serviceTarget(params),
        query: { $filter: params.filter, $top: params.top, $skip: params.skip },
        options,
      }
    );
    return response.body;
  }

  /** `HEAD /templates/{templateName}` — read the current ETag of a template. */
  async getEntityTag(params: TemplateTarget, options: RequestOptions = {}): Promise<DetailedResponse<undefined>> {
    return this.requestDetailed<undefined>("HEAD", TEMPLATE_ITEM_PATH, {
      pathParams: templateTarget(params),
      options,
    });
  }

  /** `GET /templates/{templateName}` — fetch one email template. */
  async get(params: TemplateTarget, options: RequestOptions = {}): Promise<EmailTemplateContract> {
    const response = await this.requestDetailed<EmailTemplateContract>("GET", TEMPLATE_ITEM_PATH, {
      pathParams: templateTarget(params),
      options,
    });
    return response.body;
  }

  /** `PUT /templates/{templateName}` — create or replace an email template. */
  async createOrUpdate(
    params: TemplateTarget,
    body: EmailTemplateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const response = await this.requestDetailed<EmailTemplateContract>("PUT", TEMPLATE_ITEM_PATH, {
      pathParams: templateTarget(params),
      body,
      options,
    });
    return response.body;
  }

  /** `PATCH /templates/{templateName}` — partially update an email template. */
  async update(
    params: TemplateTarget,
    body: EmailTemplateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    const response = await this.requestDetailed<EmailTemplateContract>("PATCH", TEMPLATE_ITEM_PATH, {
      pathParams: templateTarget(params),
      body,
      options,
    });
    return response.body;
  }

  /** `DELETE /templates/{templateName}` — reset an email template to its default. */
  async delete(params: TemplateTarget, options: RequestOptions = {}): Promise<DetailedResponse<undefined>> {
    return this.requestDetailed<undefined>("DELETE", TEMPLATE_ITEM_PATH, {
      pathParams: templateTarget(params),
      options,
    });
  }

  /** Execute any endpoint of {@link SDK_ENDPOINTS} and keep status/ETag metadata. */
  async requestDetailed<T>(
    method: string,
    template: string,
    init: RequestInit2 = {}
  ): Promise<DetailedResponse<T>> {
    const options = init.options ?? {};
    const url = this.buildUrl(template, init.pathParams, init.query);
    const hasBody = init.body !== undefined;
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
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        let payload: string | undefined;
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function serviceTarget(params: ServiceTarget): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function templateTarget(params: TemplateTarget): Record<string, string> {
  return { ...serviceTarget(params), templateName: params.templateName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
