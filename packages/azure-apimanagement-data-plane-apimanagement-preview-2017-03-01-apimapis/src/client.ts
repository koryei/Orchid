/**
 * Zero-dependency TypeScript SDK for the Azure API Management data-plane
 * Apis API (`2017-03-01`).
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
  { method: "GET", path: "/apis", operationId: "Api_List" },
  { method: "GET", path: "/apis/{apiId}", operationId: "Api_Get" },
  { method: "PUT", path: "/apis/{apiId}", operationId: "Api_CreateOrUpdate" },
  { method: "PATCH", path: "/apis/{apiId}", operationId: "Api_Update" },
  { method: "DELETE", path: "/apis/{apiId}", operationId: "Api_Delete" },
  { method: "GET", path: "/apis/{apiId}/operations", operationId: "ApiOperation_ListByApi" },
  { method: "GET", path: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_Get" },
  { method: "PUT", path: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_CreateOrUpdate" },
  { method: "PATCH", path: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_Update" },
  { method: "DELETE", path: "/apis/{apiId}/operations/{operationId}", operationId: "ApiOperation_Delete" },
  {
    method: "GET",
    path: "/apis/{apiId}/operations/{operationId}/policies",
    operationId: "ApiOperationPolicy_ListByOperation",
  },
  {
    method: "GET",
    path: "/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    operationId: "ApiOperationPolicy_Get",
  },
  {
    method: "PUT",
    path: "/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    operationId: "ApiOperationPolicy_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    operationId: "ApiOperationPolicy_Delete",
  },
  { method: "GET", path: "/apis/{apiId}/products", operationId: "ApiProduct_ListByApis" },
  { method: "GET", path: "/apis/{apiId}/policies", operationId: "ApiPolicy_ListByApi" },
  { method: "GET", path: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_Get" },
  { method: "PUT", path: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "DELETE", path: "/apis/{apiId}/policies/{policyId}", operationId: "ApiPolicy_Delete" },
  { method: "GET", path: "/apis/{apiId}/schemas", operationId: "ApiSchema_ListByApi" },
  { method: "GET", path: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_Get" },
  { method: "PUT", path: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_CreateOrUpdate" },
  { method: "DELETE", path: "/apis/{apiId}/schemas/{schemaId}", operationId: "ApiSchema_Delete" },
  { method: "GET", path: "/apis/{apiId}?export=true", operationId: "ApiExport_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A free-form JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** API contract entity returned by the service. */
export type ApiContract = JsonObject;

/** API operation contract entity returned by the service. */
export type OperationContract = JsonObject;

/** Schema contract entity returned by the service. */
export type SchemaContract = JsonObject;

/** Policy contract, either a JSON document or a raw XML policy string. */
export type PolicyContract = JsonObject | string;

/** Paged collection envelope used by every list operation. */
export interface PagedCollection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

export type ApiCollection = PagedCollection<ApiContract>;
export type OperationCollection = PagedCollection<OperationContract>;
export type ProductCollection = PagedCollection<JsonObject>;
export type SchemaCollection = PagedCollection<SchemaContract>;
export type PolicyCollection = PagedCollection<PolicyContract>;

/** Result of an API export operation. */
export interface ApiExportResult {
  readonly link?: string;
}

/** Format requested from `GET /apis/{apiId}?export=true`. */
export type ExportFormat =
  | "application/vnd.swagger.link+json"
  | "application/vnd.sun.wadl.link+json"
  | "application/vnd.ms.wsdl.link+xml";

/** OData paging/filter parameters shared by the list operations. */
export interface ListParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Constructor options for {@link ApimApisClient}. */
export interface ClientOptions {
  /** Service root, defaults to the Azure management endpoint. */
  baseUrl?: string;
  /** API Management subscription key sent in the `Authorization` header. */
  apiKey?: string;
  /** API version query value (default `2017-03-01`). */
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

/** Per-call options for the conditional (ETag) operations. */
export interface ConditionalOptions extends RequestOptions {
  ifMatch?: string;
}

/** Per-call options where the OpenAPI document requires `If-Match`. */
export interface RequiredConditionalOptions extends RequestOptions {
  ifMatch: string;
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

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly ifMatch?: string;
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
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
      return text;
    }
    return text;
  }
}

function pageQuery(params: ListParams): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $skip: params.skip };
}

/**
 * Typed client for the Azure API Management Apis data-plane API.
 *
 * @example
 * const client = new ApimApisClient({ apiKey: process.env.APIM_KEY });
 * const apis = await client.listApis({ top: 10 });
 */
export class ApimApisClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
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

  /** Expand `{name}` path template placeholders with percent-encoded values. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (match: string, name: string) => {
      const value = params[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /apis` — lists all APIs of the service instance. */
  async listApis(params: ListParams = {}, options: RequestOptions = {}): Promise<ApiCollection> {
    return this.send<ApiCollection>({
      method: "GET",
      path: "/apis",
      query: pageQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}` — gets one API by identifier. */
  async getApi(apiId: string, options: RequestOptions = {}): Promise<ApiContract> {
    return this.send<ApiContract>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}", { apiId }),
      signal: options.signal,
    });
  }

  /** `PUT /apis/{apiId}` — creates or updates an API. */
  async createOrUpdateApi(
    apiId: string,
    body: JsonObject,
    options: ConditionalOptions = {}
  ): Promise<ApiContract> {
    return this.send<ApiContract>({
      method: "PUT",
      path: this.expandPath("/apis/{apiId}", { apiId }),
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `PATCH /apis/{apiId}` — updates an API. */
  async updateApi(apiId: string, body: JsonObject, options: RequiredConditionalOptions): Promise<void> {
    return this.send<void>({
      method: "PATCH",
      path: this.expandPath("/apis/{apiId}", { apiId }),
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{apiId}` — deletes an API. */
  async deleteApi(apiId: string, options: RequiredConditionalOptions): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: this.expandPath("/apis/{apiId}", { apiId }),
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/operations` — lists the operations of an API. */
  async listOperations(
    apiId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationCollection> {
    return this.send<OperationCollection>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/operations", { apiId }),
      query: pageQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/operations/{operationId}` — gets one operation. */
  async getOperation(apiId: string, operationId: string, options: RequestOptions = {}): Promise<OperationContract> {
    return this.send<OperationContract>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}", { apiId, operationId }),
      signal: options.signal,
    });
  }

  /** `PUT /apis/{apiId}/operations/{operationId}` — creates or updates an operation. */
  async createOrUpdateOperation(
    apiId: string,
    operationId: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationContract> {
    return this.send<OperationContract>({
      method: "PUT",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}", { apiId, operationId }),
      body,
      signal: options.signal,
    });
  }

  /** `PATCH /apis/{apiId}/operations/{operationId}` — updates an operation. */
  async updateOperation(
    apiId: string,
    operationId: string,
    body: JsonObject,
    options: RequiredConditionalOptions
  ): Promise<void> {
    return this.send<void>({
      method: "PATCH",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}", { apiId, operationId }),
      body,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{apiId}/operations/{operationId}` — deletes an operation. */
  async deleteOperation(apiId: string, operationId: string, options: RequiredConditionalOptions): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}", { apiId, operationId }),
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/operations/{operationId}/policies` — lists operation policies. */
  async listOperationPolicies(
    apiId: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.send<PolicyCollection>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}/policies", { apiId, operationId }),
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/operations/{operationId}/policies/{policyId}` — gets an operation policy. */
  async getOperationPolicy(
    apiId: string,
    operationId: string,
    policyId: string,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.send<PolicyContract>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}/policies/{policyId}", {
        apiId,
        operationId,
        policyId,
      }),
      signal: options.signal,
    });
  }

  /** `PUT /apis/{apiId}/operations/{operationId}/policies/{policyId}` — writes an operation policy. */
  async createOrUpdateOperationPolicy(
    apiId: string,
    operationId: string,
    policyId: string,
    policy: PolicyContract,
    options: RequiredConditionalOptions
  ): Promise<PolicyContract> {
    return this.send<PolicyContract>({
      method: "PUT",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}/policies/{policyId}", {
        apiId,
        operationId,
        policyId,
      }),
      body: policy,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{apiId}/operations/{operationId}/policies/{policyId}` — deletes an operation policy. */
  async deleteOperationPolicy(
    apiId: string,
    operationId: string,
    policyId: string,
    options: RequiredConditionalOptions
  ): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: this.expandPath("/apis/{apiId}/operations/{operationId}/policies/{policyId}", {
        apiId,
        operationId,
        policyId,
      }),
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/products` — lists the products an API belongs to. */
  async listApiProducts(apiId: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ProductCollection> {
    return this.send<ProductCollection>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/products", { apiId }),
      query: pageQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/policies` — lists the policies configured at the API level. */
  async listApiPolicies(apiId: string, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.send<PolicyCollection>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/policies", { apiId }),
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/policies/{policyId}` — gets an API-level policy. */
  async getApiPolicy(apiId: string, policyId: string, options: RequestOptions = {}): Promise<PolicyContract> {
    return this.send<PolicyContract>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/policies/{policyId}", { apiId, policyId }),
      signal: options.signal,
    });
  }

  /** `PUT /apis/{apiId}/policies/{policyId}` — writes an API-level policy. */
  async createOrUpdateApiPolicy(
    apiId: string,
    policyId: string,
    policy: PolicyContract,
    options: RequiredConditionalOptions
  ): Promise<PolicyContract> {
    return this.send<PolicyContract>({
      method: "PUT",
      path: this.expandPath("/apis/{apiId}/policies/{policyId}", { apiId, policyId }),
      body: policy,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{apiId}/policies/{policyId}` — deletes an API-level policy. */
  async deleteApiPolicy(apiId: string, policyId: string, options: RequiredConditionalOptions): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: this.expandPath("/apis/{apiId}/policies/{policyId}", { apiId, policyId }),
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/schemas` — lists the schemas of an API. */
  async listApiSchemas(apiId: string, options: RequestOptions = {}): Promise<SchemaCollection> {
    return this.send<SchemaCollection>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/schemas", { apiId }),
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}/schemas/{schemaId}` — gets one API schema. */
  async getApiSchema(apiId: string, schemaId: string, options: RequestOptions = {}): Promise<SchemaContract> {
    return this.send<SchemaContract>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}/schemas/{schemaId}", { apiId, schemaId }),
      signal: options.signal,
    });
  }

  /** `PUT /apis/{apiId}/schemas/{schemaId}` — creates or updates an API schema. */
  async createOrUpdateApiSchema(
    apiId: string,
    schemaId: string,
    schema: SchemaContract,
    options: ConditionalOptions = {}
  ): Promise<SchemaContract> {
    return this.send<SchemaContract>({
      method: "PUT",
      path: this.expandPath("/apis/{apiId}/schemas/{schemaId}", { apiId, schemaId }),
      body: schema,
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `DELETE /apis/{apiId}/schemas/{schemaId}` — deletes an API schema. */
  async deleteApiSchema(apiId: string, schemaId: string, options: RequiredConditionalOptions): Promise<void> {
    return this.send<void>({
      method: "DELETE",
      path: this.expandPath("/apis/{apiId}/schemas/{schemaId}", { apiId, schemaId }),
      ifMatch: options.ifMatch,
      signal: options.signal,
    });
  }

  /** `GET /apis/{apiId}?export=true` — exports an API definition to a storage link. */
  async exportApi(apiId: string, format: ExportFormat, options: RequestOptions = {}): Promise<ApiExportResult> {
    return this.send<ApiExportResult>({
      method: "GET",
      path: this.expandPath("/apis/{apiId}", { apiId }),
      query: { export: "true" },
      accept: format,
      signal: options.signal,
    });
  }

  private async send<T>(spec: RequestSpec): Promise<T> {
    const url = this.buildUrl(spec.path, { ...spec.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", spec.accept ?? "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        if (spec.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(spec.ifMatch));
        }
        let body: string | undefined;
        if (spec.body !== undefined) {
          if (typeof spec.body === "string") {
            headers.set("Content-Type", "application/vnd.ms-azure-apim.policy.raw+xml");
            body = spec.body;
          } else {
            headers.set("Content-Type", "application/json");
            body = JSON.stringify(spec.body);
          }
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.path}`, response.status, parsed);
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
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ApimApisClient(options)`. */
export function createClient(options: ClientOptions = {}): ApimApisClient {
  return new ApimApisClient(options);
}
