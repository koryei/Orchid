/**
 * Zero-dependency TypeScript SDK for the Azure API Management data-plane
 * Email Templates API (`2017-03-01` preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TEMPLATES_PATH = "/templates";
const TEMPLATE_PATH = "/templates/{templateName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TEMPLATES_PATH, operationId: "EmailTemplate_List" },
  { method: "DELETE", path: TEMPLATE_PATH, operationId: "EmailTemplate_Delete" },
  { method: "GET", path: TEMPLATE_PATH, operationId: "EmailTemplate_Get" },
  { method: "PATCH", path: TEMPLATE_PATH, operationId: "EmailTemplate_Update" },
  { method: "PUT", path: TEMPLATE_PATH, operationId: "EmailTemplate_CreateOrUpdate" },
];

/** Email Template Name Identifiers defined by the OpenAPI document. */
export const TEMPLATE_NAMES = [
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

/** Union of the valid template identifiers. */
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

const TEMPLATE_NAME_SET: ReadonlySet<string> = new Set<string>(TEMPLATE_NAMES);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Email Template Parameter contract. */
export interface EmailTemplateParametersContractProperties {
  /** Template parameter name. */
  readonly name?: string;
  /** Template parameter title. */
  readonly title?: string;
  /** Template parameter description. */
  readonly description?: string;
}

/** Email Template Contract properties. */
export interface EmailTemplateContractProperties {
  /** Subject of the Template. */
  readonly subject: string;
  /** Email Template Body. This should be a valid XDocument. */
  readonly body: string;
  /** Title of the Template. */
  readonly title?: string;
  /** Description of the Email Template. */
  readonly description?: string;
  /** Whether the template is the default template provided by Api Management. */
  readonly isDefault?: boolean;
  /** Email Template Parameter values. */
  readonly parameters?: readonly EmailTemplateParametersContractProperties[];
}

/** Email Template details. */
export interface EmailTemplateContract extends EmailTemplateContractProperties {
  /** Identifier of the Template Contract. */
  readonly id?: string;
}

/** Email Template Update Contract properties. */
export interface EmailTemplateUpdateParameters {
  /** Subject of the Template. */
  readonly subject?: string;
  /** Title of the Template. */
  readonly title?: string;
  /** Description of the Email Template. */
  readonly description?: string;
  /** Email Template Body. This should be a valid XDocument. */
  readonly body?: string;
  /** Email Template Parameter values. */
  readonly parameters?: readonly EmailTemplateParametersContractProperties[];
}

/** Paged email template list representation. */
export interface EmailTemplateCollection {
  /** Page values. */
  readonly value?: readonly EmailTemplateContract[];
  /** Total number of entities. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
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
  /** APIM management endpoint, e.g. `https://myapimservice.management.azure-api.net`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2017-03-01`). */
  apiVersion?: string;
  /** Raw `Authorization` header value (e.g. a shared access signature). */
  authorization?: string;
  /** Bearer token shorthand, sent as `Authorization: Bearer <token>`. */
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

/** Parameters of the `EmailTemplate_List` operation. */
export interface ListEmailTemplatesParams {
  /** OData filter, e.g. `startswith(name, 'new')`. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `EmailTemplate_Get` operation. */
export interface EmailTemplateParams {
  /** Email Template Name Identifier. */
  readonly templateName: string;
}

/** Parameters of the `EmailTemplate_Delete` operation. */
export interface DeleteEmailTemplateParams extends EmailTemplateParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
}

/** Parameters of the `EmailTemplate_Update` operation. */
export interface UpdateEmailTemplateParams extends EmailTemplateParams {
  /** Update parameters. */
  readonly body: EmailTemplateUpdateParameters;
}

/** Parameters of the `EmailTemplate_CreateOrUpdate` operation. */
export interface CreateOrUpdateEmailTemplateParams extends EmailTemplateParams {
  /** ETag of the entity; required only when updating an existing template. */
  readonly ifMatch?: string;
  /** Email Template update parameters. */
  readonly body: EmailTemplateUpdateParameters;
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

const DEFAULT_BASE_URL = "https://myapimservice.management.azure-api.net";
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function pathSegment(value: string, label: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw === "." || raw === ".." || /[/\\?#\s]/.test(raw)) {
    throw new Error(`Invalid ${label}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function templateSegment(value: string): string {
  if (!TEMPLATE_NAME_SET.has(value)) {
    throw new Error(`Invalid templateName: ${String(value)}`);
  }
  return pathSegment(value, "templateName");
}

function headerValue(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label} header value`);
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
 * Typed client for the Azure API Management data-plane Email Templates API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl, accessToken });
 * const page = await client.list({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authorization =
      options.authorization ??
      (options.accessToken === undefined ? undefined : `Bearer ${options.accessToken}`);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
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

  /** Concrete collection path. */
  templatesPath(): string {
    return TEMPLATES_PATH;
  }

  /** Concrete entity path for the given email template. */
  templatePath(templateName: string): string {
    return `${TEMPLATES_PATH}/${templateSegment(templateName)}`;
  }

  /** `GET /templates` */
  async list(params: ListEmailTemplatesParams = {}, options: RequestOptions = {}): Promise<EmailTemplateCollection> {
    return this.request<EmailTemplateCollection>(
      "GET",
      this.templatesPath(),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET /templates/{templateName}` */
  async get(params: EmailTemplateParams, options: RequestOptions = {}): Promise<EmailTemplateContract> {
    return this.request<EmailTemplateContract>("GET", this.templatePath(params.templateName), {}, options);
  }

  /** `PUT /templates/{templateName}` */
  async createOrUpdate(
    params: CreateOrUpdateEmailTemplateParams,
    options: RequestOptions = {}
  ): Promise<EmailTemplateContract> {
    return this.request<EmailTemplateContract>(
      "PUT",
      this.templatePath(params.templateName),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH /templates/{templateName}` */
  async update(params: UpdateEmailTemplateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("PATCH", this.templatePath(params.templateName), {}, options, params.body);
  }

  /** `DELETE /templates/{templateName}` */
  async delete(params: DeleteEmailTemplateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.templatePath(params.templateName), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", headerValue(this.authorization, "Authorization"));
        }
        for (const [key, value] of Object.entries(headerParams)) {
          headers.set(key, headerValue(value, key));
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
        const parsed = parseBody(await response.text(), response.ok);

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
