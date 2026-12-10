/**
 * Zero-dependency TypeScript SDK for the Azure Managed Services API
 * (`apisguru-apis-azure.com-managedservices-2019-09-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.ManagedServices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions",
    operationId: "MarketplaceRegistrationDefinitions_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions/{marketplaceIdentifier}",
    operationId: "MarketplaceRegistrationDefinitions_Get",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments",
    operationId: "RegistrationAssignments_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
    operationId: "RegistrationAssignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
    operationId: "RegistrationAssignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}",
    operationId: "RegistrationAssignments_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions",
    operationId: "RegistrationDefinitions_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
    operationId: "RegistrationDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
    operationId: "RegistrationDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}",
    operationId: "RegistrationDefinitions_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Authorization tuple of a principal and a role definition. */
export interface Authorization {
  principalId?: string;
  roleDefinitionId?: string;
}

/** Marketplace plan details for a registration definition. */
export interface Plan {
  name?: string;
  product?: string;
  publisher?: string;
  version?: string;
}

/** Properties of a registration definition. */
export interface RegistrationDefinitionProperties {
  authorizations?: Authorization[];
  description?: string;
  managedByTenantId?: string;
  managedByTenantName?: string;
  provisioningState?: string;
  registrationDefinitionName?: string;
}

/** A registration definition resource. */
export interface RegistrationDefinition extends ArmResource {
  plan?: Plan;
  properties?: RegistrationDefinitionProperties;
}

/** A page of registration definitions. */
export interface RegistrationDefinitionList {
  value?: RegistrationDefinition[];
  nextLink?: string;
}

/** A page of marketplace registration definitions. */
export interface MarketplaceRegistrationDefinitionList {
  value?: RegistrationDefinition[];
  nextLink?: string;
}

/** Registration definition embedded inside a registration assignment. */
export interface RegistrationDefinitionInAssignment {
  id?: string;
  name?: string;
  type?: string;
  plan?: Plan;
  properties?: RegistrationDefinitionProperties;
}

/** Properties of a registration assignment. */
export interface RegistrationAssignmentProperties {
  provisioningState?: string;
  registrationDefinition?: RegistrationDefinitionInAssignment;
  registrationDefinitionId?: string;
}

/** A registration assignment resource. */
export interface RegistrationAssignment extends ArmResource {
  properties?: RegistrationAssignmentProperties;
}

/** A page of registration assignments. */
export interface RegistrationAssignmentList {
  value?: RegistrationAssignment[];
  nextLink?: string;
}

/** Display information of a Managed Services operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** A single Microsoft.ManagedServices operation. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

/** A page of Microsoft.ManagedServices operations. */
export interface OperationList {
  value?: Operation[];
}

/** Error body returned by Azure Resource Manager. */
export interface ErrorResponseBody {
  code?: string;
  message?: string;
}

/** Error envelope returned by Azure Resource Manager. */
export interface ErrorResponse {
  error?: ErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-09-01`. */
  apiVersion?: string;
  /** Default scope used by scope-scoped operations. */
  scope?: string;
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

/** Options accepted by the two list operations that support paging filters. */
export interface ListParams {
  scope?: string;
  filter?: string;
}

/** Options accepted by list operations that expand nested definitions. */
export interface ListAssignmentsParams {
  scope?: string;
  expandRegistrationDefinition?: boolean;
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
const DEFAULT_API_VERSION = "2019-09-01";
const PROVIDER = "/providers/Microsoft.ManagedServices";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("\\") || raw.split("/").includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeScope(scope: string): string {
  return scope
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
    .join("/");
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
 * Typed client for the Azure Managed Services API.
 *
 * @example
 * const client = new OrchidClient({ scope: `/subscriptions/${subscriptionId}` });
 * const definitions = await client.listRegistrationDefinitions();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly scope: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.scope = options.scope;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private scopeOf(scope: string | undefined): string {
    const resolved = scope ?? this.scope;
    if (!resolved) {
      throw new Error("Missing required path parameter: scope");
    }
    return encodeScope(resolved);
  }

  /** `GET /providers/Microsoft.ManagedServices/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>("GET", `${PROVIDER}/operations`, {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions`. */
  async listMarketplaceRegistrationDefinitions(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<MarketplaceRegistrationDefinitionList> {
    return this.request<MarketplaceRegistrationDefinitionList>(
      "GET",
      `/${this.scopeOf(params.scope)}${PROVIDER}/marketplaceRegistrationDefinitions`,
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/marketplaceRegistrationDefinitions/{marketplaceIdentifier}`. */
  async getMarketplaceRegistrationDefinition(
    marketplaceIdentifier: string,
    scope?: string,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>(
      "GET",
      `/${this.scopeOf(scope)}${PROVIDER}/marketplaceRegistrationDefinitions/${encodeSegment(marketplaceIdentifier)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments`. */
  async listRegistrationAssignments(
    params: ListAssignmentsParams = {},
    options: RequestOptions = {}
  ): Promise<RegistrationAssignmentList> {
    return this.request<RegistrationAssignmentList>(
      "GET",
      `/${this.scopeOf(params.scope)}${PROVIDER}/registrationAssignments`,
      { $expandRegistrationDefinition: params.expandRegistrationDefinition },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`. */
  async getRegistrationAssignment(
    registrationAssignmentId: string,
    scope?: string,
    expandRegistrationDefinition?: boolean,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment> {
    return this.request<RegistrationAssignment>(
      "GET",
      this.assignmentPath(scope, registrationAssignmentId),
      { $expandRegistrationDefinition: expandRegistrationDefinition },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`. */
  async createOrUpdateRegistrationAssignment(
    registrationAssignmentId: string,
    body: RegistrationAssignment,
    scope?: string,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment> {
    return this.request<RegistrationAssignment>(
      "PUT",
      this.assignmentPath(scope, registrationAssignmentId),
      {},
      body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`. */
  async deleteRegistrationAssignment(
    registrationAssignmentId: string,
    scope?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.assignmentPath(scope, registrationAssignmentId),
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions`. */
  async listRegistrationDefinitions(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<RegistrationDefinitionList> {
    return this.request<RegistrationDefinitionList>(
      "GET",
      `/${this.scopeOf(params.scope)}${PROVIDER}/registrationDefinitions`,
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`. */
  async getRegistrationDefinition(
    registrationDefinitionId: string,
    scope?: string,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>(
      "GET",
      this.definitionPath(scope, registrationDefinitionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`. */
  async createOrUpdateRegistrationDefinition(
    registrationDefinitionId: string,
    body: RegistrationDefinition,
    scope?: string,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>(
      "PUT",
      this.definitionPath(scope, registrationDefinitionId),
      {},
      body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`. */
  async deleteRegistrationDefinition(
    registrationDefinitionId: string,
    scope?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.definitionPath(scope, registrationDefinitionId), {}, undefined, options);
  }

  private assignmentPath(scope: string | undefined, id: string): string {
    return `/${this.scopeOf(scope)}${PROVIDER}/registrationAssignments/${encodeSegment(id)}`;
  }

  private definitionPath(scope: string | undefined, id: string): string {
    return `/${this.scopeOf(scope)}${PROVIDER}/registrationDefinitions/${encodeSegment(id)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
