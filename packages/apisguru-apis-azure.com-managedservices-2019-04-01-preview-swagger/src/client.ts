/**
 * Zero-dependency TypeScript SDK for the Azure Managed Services API
 * (`apisguru-apis-azure.com-managedservices-2019-04-01-preview-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.ManagedServices/operations",
    operationId: "Operations_List",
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

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Provisioning state of a registration definition or assignment. */
export type ProvisioningState =
  | "NotSpecified"
  | "Accepted"
  | "Running"
  | "Ready"
  | "Creating"
  | "Created"
  | "Deleting"
  | "Deleted"
  | "Canceled"
  | "Failed"
  | "Succeeded"
  | "Updating";

/** Authorization tuple containing principal id and role definition id. */
export interface Authorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** Plan details for the managed services. */
export interface Plan {
  readonly name: string;
  readonly publisher: string;
  readonly product: string;
  readonly version: string;
}

/** Object that describes a single Microsoft.ManagedServices operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
}

/** List of the operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
}

/** Error response returned by Azure Resource Manager. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Properties of a registration definition. */
export interface RegistrationDefinitionProperties {
  readonly authorizations: readonly Authorization[];
  readonly description?: string;
  readonly managedByTenantId: string;
  readonly managedByTenantName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly registrationDefinitionName?: string;
}

/** Registration definition. */
export interface RegistrationDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly plan?: Plan;
  readonly properties?: RegistrationDefinitionProperties;
  readonly type?: string;
}

/** List of registration definitions. */
export interface RegistrationDefinitionList {
  readonly nextLink?: string;
  readonly value?: readonly RegistrationDefinition[];
}

/** Registration definition embedded inside a registration assignment. */
export interface RegistrationAssignmentDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly plan?: Plan;
  readonly properties?: {
    readonly authorizations?: readonly Authorization[];
    readonly description?: string;
    readonly managedByTenantId?: string;
    readonly managedByTenantName?: string;
    readonly manageeTenantId?: string;
    readonly manageeTenantName?: string;
    readonly provisioningState?: ProvisioningState;
    readonly registrationDefinitionName?: string;
  };
  readonly type?: string;
}

/** Properties of a registration assignment. */
export interface RegistrationAssignmentProperties {
  readonly provisioningState?: ProvisioningState;
  readonly registrationDefinition?: RegistrationAssignmentDefinition;
  readonly registrationDefinitionId: string;
}

/** Registration assignment. */
export interface RegistrationAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RegistrationAssignmentProperties;
  readonly type?: string;
}

/** List of registration assignments. */
export interface RegistrationAssignmentList {
  readonly nextLink?: string;
  readonly value?: readonly RegistrationAssignment[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Parameters for listing operations. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Scope of the resource (for example `subscriptions/<id>`). */
export interface ScopeParams {
  scope: string;
  apiVersion?: string;
}

/** Parameters for listing registration assignments. */
export interface RegistrationAssignmentsListParams extends ScopeParams {
  expandRegistrationDefinition?: boolean;
}

/** Parameters addressing one registration assignment. */
export interface RegistrationAssignmentParams extends ScopeParams {
  registrationAssignmentId: string;
}

/** Parameters for reading one registration assignment. */
export interface RegistrationAssignmentGetParams extends RegistrationAssignmentParams {
  expandRegistrationDefinition?: boolean;
}

/** Parameters addressing one registration definition. */
export interface RegistrationDefinitionParams extends ScopeParams {
  registrationDefinitionId: string;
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
const DEFAULT_API_VERSION = "2019-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER = "/providers/Microsoft.ManagedServices";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeSegment(value: string): string {
  if (value.length === 0 || value === "." || value === ".." || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("/")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return sanitizeSegment(raw);
}

/** `scope` is `x-ms-skip-url-encoding`, so it may contain `/` separators. */
function sanitizeScope(value: string): string {
  if (value.length === 0 || value.includes("\\") || /[\r\n]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return value.split("/").map(sanitizeSegment).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

interface RequestShape {
  method: string;
  pathTemplate: string;
  pathParams: Record<string, string>;
  query: Record<string, QueryValue>;
  body?: unknown;
  options: RequestOptions;
}

/**
 * Typed client for the Azure Managed Services API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const definitions = await client.registrationDefinitionsList({ scope: "subscriptions/sub-1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return key === "scope" ? sanitizeScope(value) : sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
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

  /** `GET /providers/Microsoft.ManagedServices/operations` — lists the available operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    return this.request<OperationList>({
      method: "GET",
      pathTemplate: `${PROVIDER}/operations`,
      pathParams: {},
      query: {},
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments` */
  async registrationAssignmentsList(
    params: RegistrationAssignmentsListParams,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignmentList> {
    return this.request<RegistrationAssignmentList>({
      method: "GET",
      pathTemplate: `/{scope}${PROVIDER}/registrationAssignments`,
      pathParams: { scope: params.scope },
      query: { $expandRegistrationDefinition: params.expandRegistrationDefinition },
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}` */
  async registrationAssignmentsDelete(
    params: RegistrationAssignmentParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      pathTemplate: `/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`,
      pathParams: {
        scope: params.scope,
        registrationAssignmentId: params.registrationAssignmentId,
      },
      query: {},
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}` */
  async registrationAssignmentsGet(
    params: RegistrationAssignmentGetParams,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment> {
    return this.request<RegistrationAssignment>({
      method: "GET",
      pathTemplate: `/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`,
      pathParams: {
        scope: params.scope,
        registrationAssignmentId: params.registrationAssignmentId,
      },
      query: { $expandRegistrationDefinition: params.expandRegistrationDefinition },
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `PUT /{scope}/providers/Microsoft.ManagedServices/registrationAssignments/{registrationAssignmentId}` */
  async registrationAssignmentsCreateOrUpdate(
    params: RegistrationAssignmentParams,
    body: RegistrationAssignment,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment> {
    return this.request<RegistrationAssignment>({
      method: "PUT",
      pathTemplate: `/{scope}${PROVIDER}/registrationAssignments/{registrationAssignmentId}`,
      pathParams: {
        scope: params.scope,
        registrationAssignmentId: params.registrationAssignmentId,
      },
      query: {},
      body,
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions` */
  async registrationDefinitionsList(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinitionList> {
    return this.request<RegistrationDefinitionList>({
      method: "GET",
      pathTemplate: `/{scope}${PROVIDER}/registrationDefinitions`,
      pathParams: { scope: params.scope },
      query: {},
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}` */
  async registrationDefinitionsDelete(
    params: RegistrationDefinitionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      pathTemplate: `/{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}`,
      pathParams: {
        scope: params.scope,
        registrationDefinitionId: params.registrationDefinitionId,
      },
      query: {},
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}` */
  async registrationDefinitionsGet(
    params: RegistrationDefinitionParams,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>({
      method: "GET",
      pathTemplate: `/{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}`,
      pathParams: {
        scope: params.scope,
        registrationDefinitionId: params.registrationDefinitionId,
      },
      query: {},
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  /** `PUT /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions/{registrationDefinitionId}` */
  async registrationDefinitionsCreateOrUpdate(
    params: RegistrationDefinitionParams,
    body: RegistrationDefinition,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>({
      method: "PUT",
      pathTemplate: `/{scope}${PROVIDER}/registrationDefinitions/{registrationDefinitionId}`,
      pathParams: {
        scope: params.scope,
        registrationDefinitionId: params.registrationDefinitionId,
      },
      query: {},
      body,
      options: { ...options, apiVersion: params.apiVersion ?? options.apiVersion },
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(shape: RequestShape): Promise<T> {
    const { method, pathTemplate, pathParams, query, body, options } = shape;
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
