/**
 * Zero-dependency TypeScript SDK for the Apideck Customer Support API
 * (`apisguru-apis-apideck.com-customer-support-9.5.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/customer-support/customers", operationId: "customersAll" },
  { method: "POST", path: "/customer-support/customers", operationId: "customersAdd" },
  { method: "DELETE", path: "/customer-support/customers/{id}", operationId: "customersDelete" },
  { method: "GET", path: "/customer-support/customers/{id}", operationId: "customersOne" },
  { method: "PATCH", path: "/customer-support/customers/{id}", operationId: "customersUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Customer status values allowed by the specification. */
export type CustomerStatus = "active" | "archived" | "gdpr-erasure-request" | "unknown";

/** Structured postal address. */
export interface Address {
  readonly id?: string;
  readonly type?: "primary" | "secondary" | "home" | "office" | "shipping" | "billing" | "other";
  readonly string?: string;
  readonly name?: string;
  readonly line1?: string;
  readonly line2?: string;
  readonly line3?: string;
  readonly line4?: string;
  readonly street_number?: string;
  readonly city?: string;
  readonly state?: string;
  readonly postal_code?: string;
  readonly country?: string;
  readonly latitude?: string;
  readonly longitude?: string;
  readonly county?: string;
  readonly contact_name?: string;
  readonly salutation?: string;
  readonly phone_number?: string;
  readonly fax?: string;
  readonly email?: string;
  readonly website?: string;
  readonly row_version?: string;
}

/** Bank account details attached to a customer. */
export interface BankAccount {
  readonly account_number?: string;
  readonly account_name?: string;
  readonly account_type?: "bank_account" | "credit_card" | "other";
  readonly iban?: string;
  readonly bic?: string;
  readonly bsb_number?: string;
  readonly branch_identifier?: string;
  readonly bank_code?: string;
  readonly currency?: string;
}

/** Email entry of a customer. */
export interface Email {
  readonly id?: string;
  readonly email: string;
  readonly type?: "primary" | "secondary" | "work" | "personal" | "billing" | "other";
}

/** Phone number entry of a customer. */
export interface PhoneNumber {
  readonly id?: string;
  readonly country_code?: string;
  readonly area_code?: string;
  readonly number: string;
  readonly extension?: string;
  readonly type?:
    | "primary"
    | "secondary"
    | "home"
    | "work"
    | "office"
    | "mobile"
    | "assistant"
    | "fax"
    | "direct-dial-in"
    | "personal"
    | "other";
}

/** Customer resource as defined by `components.schemas.CustomerSupportCustomer`. */
export interface CustomerSupportCustomer {
  readonly id?: string;
  readonly company_name?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly individual?: boolean;
  readonly addresses?: readonly Address[];
  readonly bank_accounts?: BankAccount;
  readonly currency?: string;
  readonly emails?: readonly Email[];
  readonly phone_numbers?: readonly PhoneNumber[];
  readonly notes?: string;
  readonly tax_number?: string;
  readonly status?: CustomerStatus;
  readonly created_at?: string;
  readonly created_by?: string;
  readonly updated_at?: string;
  readonly updated_by?: string;
}

/** Fields shared by every response envelope. */
export interface ResponseEnvelope {
  readonly status_code: number;
  readonly status: string;
  readonly service: string;
  readonly resource: string;
  readonly operation: string;
}

/** Identifier payload returned by write operations. */
export interface UnifiedId {
  readonly id: string;
}

/** Response of `GET /customer-support/customers`. */
export interface GetCustomersResponse extends ResponseEnvelope {
  readonly data: readonly CustomerSupportCustomer[];
  readonly meta?: {
    readonly items_on_page?: number;
    readonly cursors?: {
      readonly previous?: string | null;
      readonly current?: string | null;
      readonly next?: string | null;
    };
  };
  readonly links?: {
    readonly previous?: string | null;
    readonly current?: string;
    readonly next?: string | null;
  };
}

/** Response of `GET /customer-support/customers/{id}`. */
export interface GetCustomerResponse extends ResponseEnvelope {
  readonly data: CustomerSupportCustomer;
}

/** Response of `POST /customer-support/customers`. */
export interface CreateCustomerResponse extends ResponseEnvelope {
  readonly data: UnifiedId;
}

/** Response of `PATCH /customer-support/customers/{id}`. */
export interface UpdateCustomerResponse extends ResponseEnvelope {
  readonly data: UnifiedId;
}

/** Response of `DELETE /customer-support/customers/{id}`. */
export interface DeleteCustomerResponse extends ResponseEnvelope {
  readonly data: UnifiedId;
}

/** Shared query parameters of list operations. */
export interface ListParams {
  readonly cursor?: string;
  readonly limit?: number;
  readonly fields?: string;
  readonly raw?: boolean;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly raw?: boolean;
  readonly serviceId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Bearer API key sent in the `Authorization` header. */
  readonly apiKey?: string;
  /** Unify application id sent as `x-apideck-app-id`. */
  readonly appId?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  readonly consumerId?: string;
  /** Default connector/service id sent as `x-apideck-service-id`. */
  readonly serviceId?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Apideck Customer Support API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "key", appId: "app", consumerId: "user" });
 * const page = await client.customersAll({ limit: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly appId: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.appId = options.appId;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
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
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /customer-support/customers` — list customers. */
  async customersAll(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<GetCustomersResponse> {
    return this.send<GetCustomersResponse>("GET", "/customer-support/customers", {
      query: {
        raw: params.raw ?? options.raw,
        cursor: params.cursor,
        limit: params.limit,
        fields: params.fields,
      },
      options,
    });
  }

  /** `POST /customer-support/customers` — create a customer. */
  async customersAdd(
    customer: CustomerSupportCustomer,
    options: RequestOptions = {}
  ): Promise<CreateCustomerResponse> {
    return this.send<CreateCustomerResponse>("POST", "/customer-support/customers", {
      query: { raw: options.raw },
      body: customer,
      options,
    });
  }

  /** `DELETE /customer-support/customers/{id}` — delete a customer. */
  async customersDelete(
    id: string,
    options: RequestOptions = {}
  ): Promise<DeleteCustomerResponse> {
    return this.send<DeleteCustomerResponse>("DELETE", "/customer-support/customers/{id}", {
      pathParams: { id },
      query: { raw: options.raw },
      options,
    });
  }

  /** `GET /customer-support/customers/{id}` — fetch one customer. */
  async customersOne(
    id: string,
    params: { fields?: string } = {},
    options: RequestOptions = {}
  ): Promise<GetCustomerResponse> {
    return this.send<GetCustomerResponse>("GET", "/customer-support/customers/{id}", {
      pathParams: { id },
      query: { raw: options.raw, fields: params.fields },
      options,
    });
  }

  /** `PATCH /customer-support/customers/{id}` — update a customer. */
  async customersUpdate(
    id: string,
    customer: CustomerSupportCustomer,
    options: RequestOptions = {}
  ): Promise<UpdateCustomerResponse> {
    return this.send<UpdateCustomerResponse>("PATCH", "/customer-support/customers/{id}", {
      pathParams: { id },
      query: { raw: options.raw },
      body: customer,
      options,
    });
  }

  private async send<T>(
    method: string,
    path: string,
    request: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, request.pathParams, request.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }
        if (this.appId !== undefined) {
          headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
        }
        if (this.consumerId !== undefined) {
          headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
        }
        const serviceId = request.options.serviceId ?? this.serviceId;
        if (serviceId !== undefined) {
          headers.set("x-apideck-service-id", sanitizeHeaderValue(serviceId));
        }
        let payload: string | undefined;
        if (request.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(request.body);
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
        request.options.signal?.removeEventListener("abort", forwardAbort);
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
