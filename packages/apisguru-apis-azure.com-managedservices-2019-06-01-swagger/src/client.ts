/**
 * Zero-dependency TypeScript SDK for the Azure Managed Services API
 * (`apisguru-apis-azure.com-managedservices-2019-06-01-swagger`).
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

/** Authorization tuple pairing a principal with a role definition. */
export interface Authorization {
  principalId?: string;
  roleDefinitionId?: string;
}

/** Marketplace plan details for a managed services registration. */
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

/** A managed services registration definition. */
export interface RegistrationDefinition extends ArmResource {
  plan?: Plan;
  properties?: RegistrationDefinitionProperties;
}

/** A page of registration definitions. */
export interface RegistrationDefinitionList {
  value?: RegistrationDefinition[];
  nextLink?: string;
}

/** Registration definition embedded inside a registration assignment. */
export interface RegistrationAssignmentRegistrationDefinition {
  id?: string;
  name?: string;
  plan?: Plan;
  properties?: RegistrationDefinitionProperties;
  type?: string;
}

/** Properties of a registration assignment. */
export interface RegistrationAssignmentProperties {
  provisioningState?: string;
  registrationDefinition?: RegistrationAssignmentRegistrationDefinition;
  registrationDefinitionId?: string;
}

/** A managed services registration assignment. */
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

/** A page of Managed Services operations. */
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
  /** ARM API version, defaults to `2019-06-01`. */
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

/** Query options accepted by the registration assignment list operation. */
export interface ListRegistrationAssignmentsParams {
  /** Return registration definition details along with every assignment. */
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
const DEFAULT_API_VERSION = "2019-06-01";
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
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeScope(value: string): string {
  return value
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
 * const client = new OrchidClient({ apiVersion: "2019-06-01" });
 * const definitions = await client.listRegistrationDefinitions("/subscriptions/sub1");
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

  /** `GET /providers/Microsoft.ManagedServices/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>("GET", "/providers/Microsoft.ManagedServices/operations", {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments`. */
  async listRegistrationAssignments(
    scope: string,
    params: ListRegistrationAssignmentsParams = {},
    options: RequestOptions = {}
  ): Promise<RegistrationAssignmentList> {
    return this.request<RegistrationAssignmentList>(
      "GET",
      this.assignmentsPath(scope),
      { $expandRegistrationDefinition: params.expandRegistrationDefinition },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}`. */
  async getRegistrationAssignment(
    scope: string,
    registrationAssignmentId: string,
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
    scope: string,
    registrationAssignmentId: string,
    body: RegistrationAssignment,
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
    scope: string,
    registrationAssignmentId: string,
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
  async listRegistrationDefinitions(scope: string, options: RequestOptions = {}): Promise<RegistrationDefinitionList> {
    return this.request<RegistrationDefinitionList>("GET", this.definitionsPath(scope), {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}`. */
  async getRegistrationDefinition(
    scope: string,
    registrationDefinitionId: string,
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
    scope: string,
    registrationDefinitionId: string,
    body: RegistrationDefinition,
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
    scope: string,
    registrationDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.definitionPath(scope, registrationDefinitionId),
      {},
      undefined,
      options
    );
  }

  private assignmentsPath(scope: string): string {
    return `/${encodeScope(scope)}/providers/Microsoft.ManagedServices/registrationAssignments`;
  }

  private assignmentPath(scope: string, id: string): string {
    return `${this.assignmentsPath(scope)}/${encodeSegment(id)}`;
  }

  private definitionsPath(scope: string): string {
    return `/${encodeScope(scope)}/providers/Microsoft.ManagedServices/registrationDefinitions`;
  }

  private definitionPath(scope: string, id: string): string {
    return `${this.definitionsPath(scope)}/${encodeSegment(id)}`;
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
