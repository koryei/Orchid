/**
 * Zero-dependency TypeScript SDK for the Azure Blueprint Assignment client
 * (`apisguru-apis-azure.com-blueprint-blueprintassignment-2017-11-11-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments",
    operationId: "Assignments_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    operationId: "Assignments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    operationId: "Assignments_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}",
    operationId: "Assignments_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Type of the Managed Service Identity used by an assignment. */
export type ManagedServiceIdentityType = "None" | "SystemAssigned" | "UserAssigned";

/** Provisioning state reported for a Blueprint assignment. */
export type AssignmentProvisioningState =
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

/** Lock mode applied to Blueprint-managed resources. */
export type AssignmentLockMode = "None" | "AllResources";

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

/** Managed Service Identity of an assignment. */
export interface ManagedServiceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: ManagedServiceIdentityType;
}

/** Shared properties between all Blueprint resources. */
export interface BlueprintResourcePropertiesBase {
  readonly description?: string;
  readonly displayName?: string;
}

/** Shared status properties between all Blueprint resources. */
export interface BlueprintResourceStatusBase {
  readonly lastModified?: string;
  readonly timeCreated?: string;
}

/** Base class for ParameterValue. */
export interface ParameterValueBase {
  readonly description?: string;
}

/** Value for the specified parameter. */
export interface ParameterValue extends ParameterValueBase {
  readonly value: unknown;
}

/** Reference to a KeyVault. */
export interface KeyVaultReference {
  readonly id: string;
}

/** Reference to a KeyVault secret. */
export interface SecretValueReference {
  readonly keyVault: KeyVaultReference;
  readonly secretName: string;
  readonly secretVersion?: string;
}

/** The reference to a secret, if the parameter should be protected. */
export interface SecretReferenceParameterValue extends ParameterValueBase {
  readonly reference: SecretValueReference;
}

/** A dictionary for parameters and their corresponding values. */
export type ParameterValueCollection = Readonly<
  Record<string, ParameterValueBase | ParameterValue | SecretReferenceParameterValue>
>;

/** Represents an Azure resource group. */
export interface ResourceGroupValue {
  readonly location?: string;
  readonly name?: string;
}

/** Maps resource group placeholders to the resource groups that will be created. */
export type ResourceGroupValueCollection = Readonly<Record<string, ResourceGroupValue>>;

/** Defines how Blueprint-managed resources will be locked. */
export interface AssignmentLockSettings {
  readonly mode?: AssignmentLockMode;
}

/** The status of a Blueprint assignment (read-only). */
export interface AssignmentStatus extends BlueprintResourceStatusBase {
  readonly [key: string]: unknown;
}

/** Detailed properties for an Assignment. */
export interface AssignmentProperties extends BlueprintResourcePropertiesBase {
  readonly blueprintId?: string;
  readonly locks?: AssignmentLockSettings;
  readonly parameters: ParameterValueCollection;
  readonly provisioningState?: AssignmentProvisioningState;
  readonly resourceGroups: ResourceGroupValueCollection;
  readonly status?: AssignmentStatus;
}

/** Represents a Blueprint assignment. */
export interface Assignment extends TrackedResource {
  readonly identity: ManagedServiceIdentity;
  readonly properties: AssignmentProperties;
}

/** List of Blueprint assignments. */
export interface AssignmentList {
  readonly nextLink?: string;
  readonly value?: readonly Assignment[];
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
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the per-assignment operations. */
export interface AssignmentParams {
  subscriptionId: string;
  assignmentName: string;
  apiVersion?: string;
}

/** Options accepted by `Assignments_CreateOrUpdate`. */
export interface AssignmentCreateOrUpdateParams extends AssignmentParams {
  body: Assignment;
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
const DEFAULT_API_VERSION = "2017-11-11-preview";
const ASSIGNMENTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments";
const ASSIGNMENT_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Blueprint Assignment resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const assignments = await client.assignmentsList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  /** Canonical OpenAPI path of the collection endpoint. */
  static readonly ASSIGNMENTS_PATH = ASSIGNMENTS_PATH;

  /** Canonical OpenAPI path of the single-assignment endpoint. */
  static readonly ASSIGNMENT_PATH = ASSIGNMENT_PATH;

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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments` — list assignments. */
  async assignmentsList(
    params: AssignmentsListParams,
    options: RequestOptions = {}
  ): Promise<AssignmentList> {
    return this.request<AssignmentList>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Blueprint/blueprintAssignments",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../blueprintAssignments/{assignmentName}` — get a Blueprint assignment. */
  async assignmentsGet(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<Assignment> {
    return this.request<Assignment>(
      "GET",
      assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../blueprintAssignments/{assignmentName}` — create or update a Blueprint assignment. */
  async assignmentsCreateOrUpdate(
    params: AssignmentCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Assignment> {
    return this.request<Assignment>(
      "PUT",
      assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../blueprintAssignments/{assignmentName}` — delete a Blueprint assignment. */
  async assignmentsDelete(
    params: AssignmentParams,
    options: RequestOptions = {}
  ): Promise<Assignment | undefined> {
    return this.request<Assignment | undefined>(
      "DELETE",
      assignmentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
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

/** Interpolate the Azure ARM single-assignment path. */
function assignmentPath(params: AssignmentParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/providers/Microsoft.Blueprint/blueprintAssignments/${encodeSegment(params.assignmentName, "assignmentName")}`
  );
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
