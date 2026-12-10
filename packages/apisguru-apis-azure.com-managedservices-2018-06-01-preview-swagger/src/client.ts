/**
 * Zero-dependency TypeScript SDK for the Azure Managed Services Resource
 * Provider (`apisguru-apis-azure.com-managedservices-2018-06-01-preview-swagger`).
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

/** Provisioning state shared by registration definitions and assignments. */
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

/** Authorization tuple pairing a principal with a role definition. */
export interface Authorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** Plan details for a marketplace managed service offer. */
export interface Plan {
  readonly name: string;
  readonly product: string;
  readonly publisher: string;
  readonly version: string;
}

/** Display metadata of a single Managed Services operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A single Microsoft.ManagedServices operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** List of Microsoft.ManagedServices operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
}

/** Nested registration definition summary carried by an assignment. */
export interface RegistrationAssignmentDefinitionSummary {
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
  readonly registrationDefinition?: RegistrationAssignmentDefinitionSummary;
  readonly registrationDefinitionId: string;
}

/** A registration assignment resource. */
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

/** Properties of a registration definition. */
export interface RegistrationDefinitionProperties {
  readonly authorizations: readonly Authorization[];
  readonly description?: string;
  readonly managedByTenantId: string;
  readonly managedByTenantName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly registrationDefinitionName?: string;
}

/** A registration definition resource. */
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

/** Nested error detail of an ARM error response. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
}

/** Error response returned by Azure Resource Manager. */
export interface ErrorResponse {
  readonly error?: ErrorDetail;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by the registration assignment collection operations. */
export interface RegistrationAssignmentsListParams {
  scope: string;
  expandRegistrationDefinition?: boolean;
  apiVersion?: string;
}

/** Options accepted by the single registration assignment operations. */
export interface RegistrationAssignmentParams {
  scope: string;
  registrationAssignmentId: string;
  expandRegistrationDefinition?: boolean;
  apiVersion?: string;
}

/** Options accepted by the registration definition collection operations. */
export interface RegistrationDefinitionsListParams {
  scope: string;
  apiVersion?: string;
}

/** Options accepted by the single registration definition operations. */
export interface RegistrationDefinitionParams {
  scope: string;
  registrationDefinitionId: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ASSIGNMENTS = "/providers/Microsoft.ManagedServices/registrationAssignments";
const DEFINITIONS = "/providers/Microsoft.ManagedServices/registrationDefinitions";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * ARM scope values are pre-expanded resource paths such as
 * `subscriptions/<id>/resourceGroups/<rg>`, so every segment is encoded while
 * the separating slashes are preserved.
 */
function encodeScope(scope: string): string {
  const trimmed = scope.replace(/^\/+|\/+$/g, "");
  const segments = trimmed.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error("Invalid path traversal segment in scope");
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
 * Typed client for the Azure Managed Services Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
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

  /** `GET /providers/Microsoft.ManagedServices/operations` — list Managed Services operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/providers/Microsoft.ManagedServices/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationAssignments`. */
  async registrationAssignmentsList(
    params: RegistrationAssignmentsListParams,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignmentList> {
    return this.request<RegistrationAssignmentList>(
      "GET",
      this.assignmentsPath(params.scope),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $expandRegistrationDefinition: params.expandRegistrationDefinition,
      },
      undefined,
      options
    );
  }

  /** `GET .../registrationAssignments/{registrationAssignmentId}`. */
  async registrationAssignmentsGet(
    params: RegistrationAssignmentParams,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment> {
    return this.request<RegistrationAssignment>(
      "GET",
      this.assignmentPath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $expandRegistrationDefinition: params.expandRegistrationDefinition,
      },
      undefined,
      options
    );
  }

  /** `PUT .../registrationAssignments/{registrationAssignmentId}`. */
  async registrationAssignmentsCreateOrUpdate(
    params: RegistrationAssignmentParams,
    body: RegistrationAssignment,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment> {
    return this.request<RegistrationAssignment>(
      "PUT",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../registrationAssignments/{registrationAssignmentId}`. */
  async registrationAssignmentsDelete(
    params: RegistrationAssignmentParams,
    options: RequestOptions = {}
  ): Promise<RegistrationAssignment | undefined> {
    return this.request<RegistrationAssignment | undefined>(
      "DELETE",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.ManagedServices/registrationDefinitions`. */
  async registrationDefinitionsList(
    params: RegistrationDefinitionsListParams,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinitionList> {
    return this.request<RegistrationDefinitionList>(
      "GET",
      this.definitionsPath(params.scope),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../registrationDefinitions/{registrationDefinitionId}`. */
  async registrationDefinitionsGet(
    params: RegistrationDefinitionParams,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>(
      "GET",
      this.definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../registrationDefinitions/{registrationDefinitionId}`. */
  async registrationDefinitionsCreateOrUpdate(
    params: RegistrationDefinitionParams,
    body: RegistrationDefinition,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition> {
    return this.request<RegistrationDefinition>(
      "PUT",
      this.definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../registrationDefinitions/{registrationDefinitionId}`. */
  async registrationDefinitionsDelete(
    params: RegistrationDefinitionParams,
    options: RequestOptions = {}
  ): Promise<RegistrationDefinition | undefined> {
    return this.request<RegistrationDefinition | undefined>(
      "DELETE",
      this.definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private assignmentsPath(scope: string): string {
    return `/${encodeScope(scope)}${ASSIGNMENTS}`;
  }

  private assignmentPath(params: RegistrationAssignmentParams): string {
    return `${this.assignmentsPath(params.scope)}/${encodeSegment(
      params.registrationAssignmentId,
      "registrationAssignmentId"
    )}`;
  }

  private definitionsPath(scope: string): string {
    return `/${encodeScope(scope)}${DEFINITIONS}`;
  }

  private definitionPath(params: RegistrationDefinitionParams): string {
    return `${this.definitionsPath(params.scope)}/${encodeSegment(
      params.registrationDefinitionId,
      "registrationDefinitionId"
    )}`;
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
