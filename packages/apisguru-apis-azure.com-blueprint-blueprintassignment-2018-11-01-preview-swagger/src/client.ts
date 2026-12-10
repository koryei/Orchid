/**
 * Zero-dependency TypeScript SDK for the Azure Blueprints assignment client
 * (`apisguru-apis-azure.com-blueprint-blueprintassignment-2018-11-01-preview-swagger`).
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
    path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments",
    operationId: "Assignments_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    operationId: "Assignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    operationId: "Assignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    operationId: "Assignments_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/WhoIsBlueprint",
    operationId: "Assignments_WhoIsBlueprint",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common properties for all Azure resources. */
export interface AzureResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Common properties for all Azure tracked resources. */
export interface TrackedResource extends AzureResourceBase {
  readonly location: string;
}

/** User-assigned managed identity. */
export interface UserAssignedIdentity {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Managed identity generic object. */
export interface ManagedServiceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: "None" | "SystemAssigned" | "UserAssigned";
  readonly userAssignedIdentities?: Record<string, UserAssignedIdentity>;
}

/** Specifies the link to a Key Vault. */
export interface KeyVaultReference {
  readonly id: string;
}

/** Reference to a Key Vault secret. */
export interface SecretValueReference {
  readonly keyVault: KeyVaultReference;
  readonly secretName: string;
  readonly secretVersion?: string;
}

/** Value for the specified parameter. Can be either 'value' or 'reference' but not both. */
export interface ParameterValue {
  readonly reference?: SecretValueReference;
  readonly value?: unknown;
}

/** A dictionary for parameters and their corresponding values. */
export type ParameterValueCollection = Record<string, ParameterValue>;

/** Represents an Azure resource group. */
export interface ResourceGroupValue {
  readonly location?: string;
  readonly name?: string;
}

/** Maps resource group placeholders to the resource groups which will be created. */
export type ResourceGroupValueCollection = Record<string, ResourceGroupValue>;

/** Defines how resources deployed by a blueprint assignment are locked. */
export interface AssignmentLockSettings {
  readonly excludedPrincipals?: readonly string[];
  readonly mode?: "None" | "AllResourcesReadOnly" | "AllResourcesDoNotDelete";
}

/** Shared properties between all blueprint resources. */
export interface BlueprintResourcePropertiesBase {
  readonly description?: string;
  readonly displayName?: string;
}

/** Shared status properties between all blueprint resources. */
export interface BlueprintResourceStatusBase {
  readonly lastModified?: string;
  readonly timeCreated?: string;
}

/** The status of a blueprint assignment. This field is readonly. */
export interface AssignmentStatus extends BlueprintResourceStatusBase {
  readonly managedResources?: readonly string[];
}

/** Detailed properties for a blueprint assignment. */
export interface AssignmentProperties extends BlueprintResourcePropertiesBase {
  readonly blueprintId?: string;
  readonly locks?: AssignmentLockSettings;
  readonly parameters: ParameterValueCollection;
  readonly provisioningState?:
    | "creating"
    | "validating"
    | "waiting"
    | "deploying"
    | "cancelling"
    | "locking"
    | "succeeded"
    | "failed"
    | "canceled"
    | "deleting";
  readonly resourceGroups: ResourceGroupValueCollection;
  readonly status?: AssignmentStatus;
}

/** Represents a blueprint assignment. */
export interface Assignment extends TrackedResource {
  readonly identity: ManagedServiceIdentity;
  readonly properties: AssignmentProperties;
}

/** List of blueprint assignments. */
export interface AssignmentList {
  readonly nextLink?: string;
  readonly value?: readonly Assignment[];
}

/** Response schema for querying the Azure Blueprints service principal in the tenant. */
export interface WhoIsBlueprintContract {
  readonly objectId?: string;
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

/** Options accepted by `Assignments_List`. */
export interface AssignmentsListParams {
  scope: string;
  apiVersion?: string;
}

/** Options accepted by the operations on a single assignment. */
export interface AssignmentParams {
  scope: string;
  assignmentName: string;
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
const DEFAULT_API_VERSION = "2018-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SCOPE_SEGMENT = /^[A-Za-z0-9._-]+$/;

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
 * Validates a scope path such as `/subscriptions/{id}` or
 * `/providers/Microsoft.Management/managementGroups/{group}`. The OpenAPI
 * document marks the scope parameter with `x-ms-skip-url-encoding`, so the
 * slashes are preserved while every other segment is validated.
 */
function normalizeScope(scope: string): string {
  const trimmed = scope.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  const segments = trimmed.split("/");
  for (const segment of segments) {
    if (!SCOPE_SEGMENT.test(segment) || segment === "." || segment === "..") {
      throw new Error(`Invalid scope segment: ${segment}`);
    }
  }
  return segments.join("/");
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
 * Typed client for the Azure Blueprints assignment API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const assignments = await client.assignmentsList({ scope: "/subscriptions/0000" });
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

  /**
   * `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments`
   * — list blueprint assignments within a subscription.
   */
  async assignmentsList(
    params: AssignmentsListParams,
    options: RequestOptions = {}
  ): Promise<AssignmentList> {
    return this.request<AssignmentList>(
      "GET",
      this.collectionPath(params.scope),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`
   * — get a blueprint assignment.
   */
  async assignmentsGet(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<Assignment> {
    return this.request<Assignment>(
      "GET",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`
   * — create or update a blueprint assignment.
   */
  async assignmentsCreateOrUpdate(
    params: AssignmentParams & { body: Assignment },
    options: RequestOptions = {}
  ): Promise<Assignment> {
    return this.request<Assignment>(
      "PUT",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}`
   * — delete a blueprint assignment.
   */
  async assignmentsDelete(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<Assignment | undefined> {
    return this.request<Assignment | undefined>(
      "DELETE",
      this.assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST /{scope}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}/WhoIsBlueprint`
   * — get the Blueprints service SPN objectId.
   */
  async assignmentsWhoIsBlueprint(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<WhoIsBlueprintContract> {
    return this.request<WhoIsBlueprintContract>(
      "POST",
      `${this.assignmentPath(params)}/WhoIsBlueprint`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(scope: string): string {
    return `/${normalizeScope(scope)}/providers/Microsoft.Blueprint/blueprintAssignments`;
  }

  private assignmentPath(params: AssignmentParams): string {
    return (
      `${this.collectionPath(params.scope)}/` +
      encodeSegment(params.assignmentName, "assignmentName")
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
