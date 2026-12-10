/**
 * Zero-dependency TypeScript SDK for the OSDB REST API v1
 * (`apisguru-apis-openlinksw.com-osdb-1.0.0-openapi`).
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
  { method: "GET", path: "/api/v1/actions/{serviceId}", operationId: "listActions" },
  { method: "GET", path: "/api/v1/actions/{serviceId}/{actionId}", operationId: "describeAction" },
  { method: "POST", path: "/api/v1/actions/{serviceId}/{actionId}/exec", operationId: "executeAction" },
  { method: "GET", path: "/api/v1/actions/{serviceId}/{actionId}/help", operationId: "actionHelp" },
  { method: "GET", path: "/api/v1/login", operationId: "login" },
  { method: "GET", path: "/api/v1/logout", operationId: "logout" },
  { method: "GET", path: "/api/v1/services", operationId: "listServices" },
  { method: "POST", path: "/api/v1/services", operationId: "loadService" },
  { method: "GET", path: "/api/v1/services/{serviceId}", operationId: "describeService" },
  { method: "DELETE", path: "/api/v1/services/{serviceId}", operationId: "unloadService" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameter location as declared by an OSDB entry point. */
export type EntryPointParameterType = "query" | "header" | "uri" | "path" | "body";

/** HTTP method supported by an OSDB entry point. */
export type EntryPointHttpMethod = "GET" | "PUT" | "POST" | "DELETE";

/** Output type selector accepted by the execute action endpoint. */
export type OutputType = "url_only" | "generate_rdf" | "display_rdf";

/** Status discriminator shared by OSDB success envelopes. */
export type SuccessStatus = "success";

/** Status discriminator used by OSDB error envelopes. */
export type ErrorStatus = "error";

/** One parameter of an entry point. */
export interface EntryPointParameter {
  readonly description?: string;
  readonly display_name?: string;
  readonly parameter_name: string;
  readonly permitted_values?: readonly string[];
  readonly required: number;
  readonly type: EntryPointParameterType;
}

/** The callable entry point of an action. */
export interface EntryPoint {
  readonly content_types?: readonly string[];
  readonly description?: string;
  readonly encoding_types?: readonly string[];
  readonly http_method: EntryPointHttpMethod;
  readonly name?: string;
  readonly parameters?: readonly EntryPointParameter[];
  readonly url?: string;
  readonly url_template?: string;
}

/** A service action description. */
export interface ActionDescription {
  readonly action_id: string;
  readonly description?: string;
  readonly entry_point: EntryPoint;
}

/** Help text for a service action. */
export interface ActionHelp {
  readonly action_id: string;
  readonly help_text: string;
  readonly service_id: string;
}

/** A registered service description. */
export interface ServiceDescription {
  readonly description?: string;
  readonly import_source_uri?: string;
  readonly service_id: string;
  readonly service_name: string;
}

/** Common shape of every OSDB JSON envelope. */
export interface OsdbEnvelope<T> {
  readonly api: string;
  readonly method: string;
  readonly response: T;
  readonly status: string;
}

/** `GET /api/v1/actions/{serviceId}` response. */
export type ListActionsResponse = OsdbEnvelope<readonly ActionDescription[]>;

/** `GET /api/v1/actions/{serviceId}/{actionId}` response. */
export type DescribeActionResponse = OsdbEnvelope<ActionDescription>;

/** `GET /api/v1/actions/{serviceId}/{actionId}/help` response. */
export type ActionHelpResponse = OsdbEnvelope<ActionHelp>;

/** `GET /api/v1/login` response. */
export interface LoginResponse {
  readonly api: string;
  readonly method: string;
  readonly response: { readonly user: string };
  readonly status: string;
}

/** `GET /api/v1/logout` response. */
export interface LogoutResponse {
  readonly api: string;
  readonly method: string;
  readonly response: { readonly user: string };
  readonly status: string;
}

/** `GET /api/v1/services` response. */
export type ListServicesResponse = OsdbEnvelope<readonly ServiceDescription[]>;

/** `GET /api/v1/services/{serviceId}` response. */
export type DescribeServiceResponse = OsdbEnvelope<ServiceDescription>;

/** Confirmation envelope returned by the service registry mutations. */
export interface ServiceMutationResponse {
  readonly api: string;
  readonly method: string;
  readonly response: string;
  readonly status: string;
}

/** Body accepted by `POST /api/v1/services`. */
export interface LoadServiceBody {
  /** URL of the resource containing the service description to load. */
  readonly service_description_url: string;
  /** Service ID used to uniquely identify the service. */
  readonly service_moniker?: string;
}

/**
 * Body accepted by `POST /api/v1/actions/{serviceId}/{actionId}/exec`.
 *
 * Action specific properties are supplied alongside the OSDB-specific ones,
 * hence the index signature.
 */
export interface ExecBody {
  readonly "osdb:output_type"?: OutputType;
  readonly "osdb:response_format"?: string;
  readonly "osdb:body_data_raw"?: string;
  readonly "osdb:body_data_src_url"?: string;
  readonly "osdb:body_data_encoding"?: string;
  readonly [actionSpecificProperty: string]: unknown;
}

/** Error envelope returned by every OSDB operation on failure. */
export interface ErrorModel {
  readonly api?: string;
  readonly method?: string;
  readonly response?: string;
  readonly status?: ErrorStatus;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://osdb.openlinksw.com/osdb";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.includes("json") || /^\s*[[{]/.test(text);
  if (looksJson) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the OSDB REST API v1.
 *
 * @example
 * const client = new OrchidClient();
 * const services = await client.listServices();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /api/v1/actions/{serviceId}` — actions supported by a service. */
  async listActions(serviceId: string, options: RequestOptions = {}): Promise<ListActionsResponse> {
    return this.request<ListActionsResponse>(
      "GET",
      `/api/v1/actions/${encodeSegment(serviceId, "serviceId")}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /api/v1/actions/{serviceId}/{actionId}` — describe one action. */
  async describeAction(
    serviceId: string,
    actionId: string,
    options: RequestOptions = {}
  ): Promise<DescribeActionResponse> {
    return this.request<DescribeActionResponse>(
      "GET",
      `/api/v1/actions/${encodeSegment(serviceId, "serviceId")}/${encodeSegment(actionId, "actionId")}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /api/v1/actions/{serviceId}/{actionId}/exec` — execute an action. */
  async executeAction(
    serviceId: string,
    actionId: string,
    body: ExecBody = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `/api/v1/actions/${encodeSegment(serviceId, "serviceId")}/${encodeSegment(actionId, "actionId")}/exec`,
      {},
      body,
      options
    );
  }

  /** `GET /api/v1/actions/{serviceId}/{actionId}/help` — action help text. */
  async actionHelp(
    serviceId: string,
    actionId: string,
    options: RequestOptions = {}
  ): Promise<ActionHelpResponse> {
    return this.request<ActionHelpResponse>(
      "GET",
      `/api/v1/actions/${encodeSegment(serviceId, "serviceId")}/${encodeSegment(actionId, "actionId")}/help`,
      {},
      undefined,
      options
    );
  }

  /** `GET /api/v1/login` — authenticate the current WebID session. */
  async login(options: RequestOptions = {}): Promise<LoginResponse> {
    return this.request<LoginResponse>("GET", "/api/v1/login", {}, undefined, options);
  }

  /** `GET /api/v1/logout` — end the current OSDB session. */
  async logout(options: RequestOptions = {}): Promise<LogoutResponse> {
    return this.request<LogoutResponse>("GET", "/api/v1/logout", {}, undefined, options);
  }

  /** `GET /api/v1/services` — every service registered with OSDB. */
  async listServices(options: RequestOptions = {}): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>("GET", "/api/v1/services", {}, undefined, options);
  }

  /** `POST /api/v1/services` — load a service description into the registry. */
  async loadService(
    body: LoadServiceBody,
    options: RequestOptions = {}
  ): Promise<ServiceMutationResponse> {
    return this.request<ServiceMutationResponse>("POST", "/api/v1/services", {}, body, options);
  }

  /** `GET /api/v1/services/{serviceId}` — describe one registered service. */
  async describeService(
    serviceId: string,
    options: RequestOptions = {}
  ): Promise<DescribeServiceResponse> {
    return this.request<DescribeServiceResponse>(
      "GET",
      `/api/v1/services/${encodeSegment(serviceId, "serviceId")}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /api/v1/services/{serviceId}` — remove a service from the registry. */
  async unloadService(
    serviceId: string,
    options: RequestOptions = {}
  ): Promise<ServiceMutationResponse> {
    return this.request<ServiceMutationResponse>(
      "DELETE",
      `/api/v1/services/${encodeSegment(serviceId, "serviceId")}`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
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
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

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
