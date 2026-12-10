/**
 * Zero-dependency TypeScript SDK for the Apacta API
 * (`apisguru-apis-apacta.com-0.0.42-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/**
 * Compact `[path, methods]` table mirroring the OpenAPI document exactly:
 * every `(METHOD, path)` pair of the specification appears once.
 */
const ENDPOINT_TABLE: readonly (readonly [string, string])[] = [
  ["/activities", "get,post"],
  ["/activities/bulkDelete", "delete"],
  ["/activities/{activity_id}", "delete,put"],
  ["/cities", "get"],
  ["/cities/{city_id}", "get"],
  ["/clocking_records", "get,post"],
  ["/clocking_records/checkout", "post"],
  ["/clocking_records/{clocking_record_id}", "delete,get,put"],
  ["/companies", "get"],
  ["/companies/subscription_self_service", "get"],
  ["/companies/{company_id}", "get"],
  ["/companies/{company_id}/companies_integration_feature_settings", "get,post"],
  ["/companies/{company_id}/companies_integration_feature_settings/{c_integration_feature_setting_id}", "get,put"],
  ["/companies/{company_id}/form_templates/", "get"],
  ["/companies/{company_id}/form_templates/{form_template_id}", "delete,get"],
  ["/companies/{company_id}/integration_feature_settings", "get"],
  ["/companies/{company_id}/integration_feature_settings/{integration_feature_setting_id}", "get"],
  ["/companies/{company_id}/integration_settings", "get,post"],
  ["/companies/{company_id}/integration_settings/{companies_integration_setting_id}", "delete,get,put"],
  ["/companies/{company_id}/price_margins/{price_margins_id}", "delete,get,post"],
  ["/companies_vendors", "get,post"],
  ["/companies_vendors/bulkDelete", "delete"],
  ["/companies_vendors/{companies_vendor_id}", "delete,get,put"],
  ["/companies_vendors/{companies_vendor_id}/expense_statistics", "get"],
  ["/company_settings", "get"],
  ["/contact_custom_field_attributes", "get"],
  ["/contact_custom_field_attributes/{contact_custom_field_attribute_id}", "get"],
  ["/contact_types", "get"],
  ["/contact_types/{contact_type_id}", "get"],
  ["/contacts", "get,post"],
  ["/contacts/bulkDelete", "delete"],
  ["/contacts/{contact_id}", "delete,get,put"],
  ["/contacts/{contact_id}/contact_custom_field_values", "get"],
  ["/contacts/{contact_id}/contact_persons", "get,post"],
  ["/contacts/{contact_id}/contact_persons/{contact_person_id}", "delete,get,put"],
  ["/countries", "get"],
  ["/countries/{country_id}", "get"],
  ["/currencies", "get"],
  ["/currencies/{currency_id}", "get"],
  ["/driving_types", "get,post"],
  ["/driving_types/bulkDelete", "delete"],
  ["/driving_types/{driving_type_id}", "delete,get,put"],
  ["/employee_hours", "get"],
  ["/events", "get,post"],
  ["/events/is_user_free", "get"],
  ["/events/{event_id}", "delete,get,put"],
  ["/expense_files", "get,post"],
  ["/expense_files/{expense_file_id}", "delete,get,put"],
  ["/expense_lines", "get,post"],
  ["/expense_lines/{expense_line_id}", "delete,get,put"],
  ["/expenses", "get,post"],
  ["/expenses/bulkDelete", "delete"],
  ["/expenses/highest_amount", "get"],
  ["/expenses/sendEmails", "delete"],
  ["/expenses/{expense_id}", "delete,get,put"],
  ["/expenses/{expense_id}/original_files", "get"],
  ["/expenses/{expense_id}/original_files/{file_id}", "get"],
  ["/financial_statistics", "get"],
  ["/financial_statistics/expensesSalesPrice", "get"],
  ["/financial_statistics/invoicedAmount", "get"],
  ["/financial_statistics/margin", "get"],
  ["/financial_statistics/materialRentalsCostPrice", "get"],
  ["/financial_statistics/overview", "get"],
  ["/financial_statistics/productsCostPrice", "get"],
  ["/financial_statistics/workingHours", "get"],
  ["/form_field_types", "get"],
  ["/form_field_types/{form_field_type_id}", "get"],
  ["/form_fields", "post"],
  ["/form_fields/{form_field_id}", "get"],
  ["/form_templates", "get"],
  ["/form_templates/{form_template_id}", "get"],
  ["/forms", "get,post"],
  ["/forms/undelete/{form_id}", "get"],
  ["/forms/view_time_form_pdf/{form_id}", "get"],
  ["/forms/{form_id}", "delete,get,put"],
  ["/integrations", "get"],
  ["/integrations/billysAuthenticate", "post"],
  ["/integrations/contactsSync", "get"],
  ["/integrations/productsSync", "get"],
  ["/integrations/{integration_id}", "get"],
  ["/invoice_line_text_template", "get,post"],
  ["/invoice_line_text_template/{invoice_line_text_template_id}", "delete,get,post"],
  ["/invoice_line_texts/", "post"],
  ["/invoice_line_texts/{invoice_line_text_id}", "post"],
  ["/invoice_lines", "get,post"],
  ["/invoice_lines/{invoice_line_id}", "delete,get,put"],
  ["/invoices", "get,post"],
  ["/invoices/bulkDelete", "delete"],
  ["/invoices/vatOptions", "get"],
  ["/invoices/{invoice_id}", "delete,get,put"],
  ["/invoices/{invoice_id}/copy", "post"],
  ["/invoices/{invoice_id}/emails/{email_id}", "get"],
  ["/invoices/{invoice_id}/files", "get,post"],
  ["/invoices/{invoice_id}/files/{file_id}", "delete,get"],
  ["/invoices/{invoice_id}/linkProjectPdf", "post"],
  ["/invoices/{invoice_id}/unlinkProjectPdf", "post"],
  ["/mass_messages_users", "get"],
  ["/mass_messages_users/{mass_messages_user_id}", "get,put"],
  ["/materials", "get,post"],
  ["/materials/{material_id}", "delete,get,put"],
  ["/materials/{material_id}/rentals/", "get,post"],
  ["/materials/{material_id}/rentals/checkout/", "post"],
  ["/materials/{material_id}/rentals/{material_rental_id}/", "delete,get,put"],
  ["/offer_statuses", "get,post"],
  ["/offer_statuses/bulkDelete", "delete"],
  ["/offer_statuses/{offer_status_id}", "delete,get,put"],
  ["/offers", "get,post"],
  ["/offers/{offer_id}", "delete,get,put"],
  ["/offers/{offer_id}/changelog", "get"],
  ["/overview/rejection_reasons", "get"],
  ["/payment_term_types", "get"],
  ["/payment_term_types/{payment_term_type_id}", "get"],
  ["/payment_terms", "get"],
  ["/payment_terms/erp", "get"],
  ["/payment_terms/{payment_term_id}", "get"],
  ["/ping", "get"],
  ["/products", "get,post"],
  ["/products/bulkDelete", "delete"],
  ["/products/undelete/{product_id}", "post"],
  ["/products/{product_id}", "delete,get,put"],
  ["/products/{product_id}/uploadImage", "post"],
  ["/products/{product_id}/variants", "get,post"],
  ["/products/{product_id}/variants/{variant_type}/{variant_id}", "delete"],
  ["/project_custom_field_attributes", "get"],
  ["/project_custom_field_attributes/{project_custom_field_attribute_id}", "get"],
  ["/project_status_types", "get"],
  ["/project_statuses", "get,post"],
  ["/project_statuses/add_default", "post"],
  ["/project_statuses/bulkDelete", "delete"],
  ["/project_statuses/{project_status_id}", "delete,get,put"],
  ["/projects", "get,post"],
  ["/projects/has_projects_with_custom_statuses", "get"],
  ["/projects/{project_id}", "delete,get,put"],
  ["/projects/{project_id}/all_files", "get"],
  ["/projects/{project_id}/files", "get"],
  ["/projects/{project_id}/files/{file_id}/", "delete,get,put"],
  ["/projects/{project_id}/project_files", "get,post"],
  ["/projects/{project_id}/project_files/{project_file_id}/", "delete,get,put"],
  ["/projects/{project_id}/send_bulk_pdf", "post"],
  ["/projects/{project_id}/users/", "get,post"],
  ["/projects/{project_id}/users/{user_id}", "delete,get"],
  ["/reports", "get"],
  ["/roles", "get"],
  ["/stock_locations", "get,post"],
  ["/stock_locations/{location_id}", "delete,get,put"],
  ["/time_entries", "get,post"],
  ["/time_entries/{time_entry_id}", "delete,get,put"],
  ["/time_entry_intervals", "get"],
  ["/time_entry_intervals/{time_entry_interval_id}", "get"],
  ["/time_entry_rates", "get,post"],
  ["/time_entry_rates/{time_entry_rate_id}", "delete,get,put"],
  ["/time_entry_rule_groups", "get"],
  ["/time_entry_types", "get,post"],
  ["/time_entry_types/bulkActivate", "post"],
  ["/time_entry_types/bulkDeactivate", "post"],
  ["/time_entry_types/bulkDelete", "delete"],
  ["/time_entry_types/{time_entry_type_id}", "delete,get,put"],
  ["/time_entry_unit_types", "get"],
  ["/time_entry_unit_types/{time_entry_unit_type_id}", "get"],
  ["/time_entry_value_types", "get"],
  ["/time_entry_value_types/{time_entry_value_type_id}", "get"],
  ["/user_custom_field_attributes", "get"],
  ["/user_custom_field_attributes/{user_custom_field_attribute_id}", "get"],
  ["/users", "get,post"],
  ["/users/bulkActivate", "post"],
  ["/users/bulkDeactivate", "post"],
  ["/users/resendWelcomeSms", "get"],
  ["/users/{user_id}", "delete,get,put"],
  ["/users/{user_id}/integration_settings", "get,post"],
  ["/users/{user_id}/integration_settings/{integration_settings_user_id}", "delete,get,put"],
  ["/users/{user_id}/uploadImage", "post"],
  ["/users/{user_id}/user_custom_field_value", "get"],
  ["/users/{user_id}/user_custom_field_value/{user_custom_field_value_id}", "get,put"],
  ["/vendor_product_price_files", "get,post"],
  ["/vendor_product_price_files/{vendor_product_price_file_id}", "get"],
  ["/vendor_products", "get"],
  ["/vendor_products/{vendor_product_id}", "get"],
  ["/vendors", "get,post"],
  ["/vendors/{vendor_id}", "delete,get,put"],
  ["/wages/downloadSalaryFile", "get"],
  ["/wall_comments", "post"],
  ["/wall_comments/{wall_comment_id}", "get"],
  ["/wall_posts", "get,post"],
  ["/wall_posts/{wall_post_id}", "get"],
  ["/wall_posts/{wall_post_id}/wall_comments", "get"],
];

function operationIdFor(method: string, path: string): string {
  const cleaned = path
    .split("/")
    .filter((segment) => segment !== "")
    .map((segment) => {
      const param = /^\{(.+)\}$/.exec(segment);
      return param ? `by_${param[1] ?? ""}` : segment;
    })
    .join("_")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${cleaned === "" ? "root" : cleaned}`;
}

function uniqueOperationIds(): Map<string, string> {
  const seen = new Map<string, number>();
  const ids = new Map<string, string>();
  for (const [path, methods] of ENDPOINT_TABLE) {
    for (const method of methods.split(",")) {
      const base = operationIdFor(method, path);
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      ids.set(`${method} ${path}`, count === 1 ? base : `${base}_${count}`);
    }
  }
  return ids;
}

const OPERATION_IDS = uniqueOperationIds();

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.flatMap(([path, methods]) =>
  methods.split(",").map((method) => ({
    method: method.toUpperCase(),
    path,
    operationId: OPERATION_IDS.get(`${method} ${path}`) ?? operationIdFor(method, path),
  }))
);

/** Path parameter names required by a path template, in declaration order. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name !== "");
}

/** API root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://app.apacta.com/api/v1";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/** Reject CRLF sequences that would allow header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode a path parameter, rejecting traversal payloads. */
export function encodePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Value accepted as a request body. */
export type BodyValue = unknown;

/** Per-call options for {@link OrchidClient.request}. */
export interface RequestOptions {
  /** Values for the `{placeholders}` of the path template. */
  path?: Record<string, PathValue>;
  /** Query-string parameters; arrays are joined with commas. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: BodyValue;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal, forwarded to `fetch`. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Optional session token sent as the `x-auth-token` header. */
  authToken?: string;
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
 * Typed client for the Apacta API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APACTA_API_KEY });
 * const ping = await client.request("GET", "/ping");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly authToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.authToken = options.authToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path, filling path parameters. */
  buildUrl(pathTemplate: string, pathParams?: Record<string, PathValue>, query?: Record<string, QueryValue>): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
    }
    if (this.apiKey !== undefined && !url.searchParams.has("api_key")) {
      url.searchParams.set("api_key", this.apiKey);
    }
    return url;
  }

  /** Execute one OpenAPI operation. */
  async request<T = unknown>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.path, options.query);
    const upperMethod = method.toUpperCase();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.authToken !== undefined) {
          headers.set("x-auth-token", sanitizeHeaderValue(this.authToken));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
  }

  /** `GET /ping` — check that the API is up and the API key works. */
  async ping(signal?: AbortSignal): Promise<{ status?: string }> {
    return this.request<{ status?: string }>("GET", "/ping", { signal });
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
