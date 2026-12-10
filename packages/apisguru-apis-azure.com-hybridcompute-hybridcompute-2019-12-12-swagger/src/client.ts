/**
 * Zero-dependency TypeScript SDK for the Azure Hybrid Compute Management API
 * (`apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-12-12-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.HybridCompute/operations";
const MACHINES_BY_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines";
const MACHINES_BY_RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines";
const MACHINE_PATH = `${MACHINES_BY_RESOURCE_GROUP_PATH}/{name}`;
const MACHINE_EXTENSIONS_PATH = `${MACHINE_PATH}/extensions`;
const MACHINE_EXTENSION_PATH = `${MACHINE_EXTENSIONS_PATH}/{extensionName}`;
const MACHINE_RECONNECT_PATH = `${MACHINE_PATH}/reconnect`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: MACHINES_BY_SUBSCRIPTION_PATH, operationId: "Machines_ListBySubscription" },
  { method: "GET", path: MACHINES_BY_RESOURCE_GROUP_PATH, operationId: "Machines_ListByResourceGroup" },
  { method: "DELETE", path: MACHINE_PATH, operationId: "Machines_Delete" },
  { method: "GET", path: MACHINE_PATH, operationId: "Machines_Get" },
  { method: "PATCH", path: MACHINE_PATH, operationId: "Machines_Update" },
  { method: "PUT", path: MACHINE_PATH, operationId: "Machines_CreateOrUpdate" },
  { method: "GET", path: MACHINE_EXTENSIONS_PATH, operationId: "MachineExtensions_List" },
  { method: "DELETE", path: MACHINE_EXTENSION_PATH, operationId: "MachineExtensions_Delete" },
  { method: "GET", path: MACHINE_EXTENSION_PATH, operationId: "MachineExtensions_Get" },
  { method: "PATCH", path: MACHINE_EXTENSION_PATH, operationId: "MachineExtensions_Update" },
  { method: "PUT", path: MACHINE_EXTENSION_PATH, operationId: "MachineExtensions_CreateOrUpdate" },
  { method: "POST", path: MACHINE_RECONNECT_PATH, operationId: "Machines_Reconnect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Metadata pertaining to the geographic location of a resource. */
export interface LocationData {
  city?: string;
  countryOrRegion?: string;
  district?: string;
  name: string;
}

/** Instance view status of a machine extension. */
export interface MachineExtensionInstanceViewStatus {
  code?: string;
  displayStatus?: string;
  level?: "Info" | "Warning" | "Error";
  message?: string;
  time?: string;
}

/** Instance view of a machine extension. */
export interface MachineExtensionInstanceView {
  name?: string;
  status?: MachineExtensionInstanceViewStatus;
  type?: string;
  typeHandlerVersion?: string;
}

/** Operating system profile of a hybrid machine. */
export interface OSProfile {
  computerName?: string;
}

/** A single error detail entry. */
export interface ErrorDetail {
  code: string;
  message: string;
  target?: string;
  details?: ErrorDetail[];
}

/** The resource management error response. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorResponse[];
  additionalInfo?: { type?: string; info?: Record<string, unknown> }[];
}

/** Managed identity of a resource. */
export interface ResourceIdentity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned";
}

/** Describes the properties of a hybrid machine. */
export interface MachineProperties {
  agentVersion?: string;
  clientPublicKey?: string;
  displayName?: string;
  errorDetails?: ErrorDetail[];
  extensions?: MachineExtensionInstanceView[];
  lastStatusChange?: string;
  locationData?: LocationData;
  machineFqdn?: string;
  osName?: string;
  osProfile?: OSProfile;
  osVersion?: string;
  provisioningState?: string;
  status?: "Connected" | "Disconnected" | "Error";
  vmId?: string;
}

/** Describes a hybrid machine. */
export interface Machine {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  identity?: ResourceIdentity;
  properties?: MachineProperties;
}

/** ARM updatable properties of a hybrid machine. */
export interface MachineUpdateProperties {
  locationData?: LocationData;
}

/** Describes a hybrid machine update. */
export interface MachineUpdate {
  tags?: Record<string, string>;
  identity?: ResourceIdentity;
  properties?: MachineUpdateProperties;
}

/** Properties required to reconnect a hybrid machine. */
export interface MachineReconnectProperties {
  clientPublicKey?: string;
  vmId?: string;
}

/** Describes a hybrid machine reconnect request. */
export interface MachineReconnect {
  properties?: MachineReconnectProperties;
}

/** Describes the properties of a machine extension. */
export interface MachineExtensionProperties {
  forceUpdateTag?: string;
  publisher?: string;
  type?: string;
  typeHandlerVersion?: string;
  autoUpgradeMinorVersion?: boolean;
  settings?: Record<string, unknown>;
  protectedSettings?: Record<string, unknown>;
  provisioningState?: string;
  instanceView?: MachineExtensionInstanceView;
}

/** Describes a machine extension. */
export interface MachineExtension {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  properties?: MachineExtensionProperties;
}

/** Describes the updatable properties of a machine extension. */
export interface MachineExtensionUpdateProperties {
  forceUpdateTag?: string;
  publisher?: string;
  type?: string;
  typeHandlerVersion?: string;
  autoUpgradeMinorVersion?: boolean;
  settings?: Record<string, unknown>;
  protectedSettings?: Record<string, unknown>;
}

/** Describes a machine extension update. */
export interface MachineExtensionUpdate {
  tags?: Record<string, string>;
  properties?: MachineExtensionUpdateProperties;
}

/** The list hybrid machine operation response. */
export interface MachineListResult {
  value: Machine[];
  nextLink?: string;
}

/** Describes the machine extensions list result. */
export interface MachineExtensionsListResult {
  value?: MachineExtension[];
  nextLink?: string;
}

/** Display properties of a compute operation. */
export interface OperationValueDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** Describes the properties of a compute operation value. */
export interface OperationValue {
  name?: string;
  display?: OperationValueDisplay;
  origin?: string;
}

/** The list compute operation response. */
export interface OperationListResult {
  value?: OperationValue[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-12-12`. */
  apiVersion?: string;
  /** Bearer token forwarded as `Authorization: Bearer <token>`. */
  token?: string;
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

/** Scope of an operation addressed by subscription. */
export interface SubscriptionScope {
  subscriptionId: string;
  apiVersion?: string;
}

/** Scope of an operation addressed by resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of an operation addressed by machine name. */
export interface MachineScope extends ResourceGroupScope {
  name: string;
}

/** Scope of an operation addressed by extension name. */
export interface MachineExtensionScope extends MachineScope {
  extensionName: string;
}

/** Parameters of `Operations_List`. */
export interface ListOperationsParams {
  apiVersion?: string;
}

/** Parameters of `Machines_Get`. */
export interface GetMachineParams extends MachineScope {
  expand?: "instanceView";
}

/** Parameters of `MachineExtensions_List`. */
export interface ListMachineExtensionsParams extends MachineScope {
  expand?: string;
}

/** Parameters carrying a {@link Machine} request body. */
export interface MachineBodyParams extends MachineScope {
  body: Machine;
}

/** Parameters carrying a {@link MachineUpdate} request body. */
export interface MachineUpdateBodyParams extends MachineScope {
  body: MachineUpdate;
}

/** Parameters carrying a {@link MachineReconnect} request body. */
export interface MachineReconnectParams extends MachineScope {
  body: MachineReconnect;
}

/** Parameters carrying a {@link MachineExtension} request body. */
export interface MachineExtensionBodyParams extends MachineExtensionScope {
  body: MachineExtension;
}

/** Parameters carrying a {@link MachineExtensionUpdate} request body. */
export interface MachineExtensionUpdateParams extends MachineExtensionScope {
  body: MachineExtensionUpdate;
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
const DEFAULT_API_VERSION = "2019-12-12";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  let out = template;
  for (const [key, value] of Object.entries(params)) {
    const token = `{${key}}`;
    if (out.includes(token)) {
      out = out.split(token).join(encodePathParam(value));
    }
  }
  if (out.includes("{")) {
    throw new Error(`Unresolved path parameter in ${template}`);
  }
  return out;
}

function subscriptionPath(scope: SubscriptionScope): Record<string, string> {
  return { subscriptionId: scope.subscriptionId };
}

function resourceGroupPath(scope: ResourceGroupScope): Record<string, string> {
  return { ...subscriptionPath(scope), resourceGroupName: scope.resourceGroupName };
}

function machinePath(scope: MachineScope): Record<string, string> {
  return { ...resourceGroupPath(scope), name: scope.name };
}

function extensionPath(scope: MachineExtensionScope): Record<string, string> {
  return { ...machinePath(scope), extensionName: scope.extensionName };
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
 * Typed client for the Azure Hybrid Compute Management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const machines = await client.listMachinesBySubscription({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.HybridCompute/operations` — list hybrid compute operations. */
  async listOperations(params: ListOperationsParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      {},
      { "api-version": params.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines`. */
  async listMachinesBySubscription(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<MachineListResult> {
    return this.request<MachineListResult>(
      "GET",
      MACHINES_BY_SUBSCRIPTION_PATH,
      subscriptionPath(params),
      { "api-version": params.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines`. */
  async listMachinesByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<MachineListResult> {
    return this.request<MachineListResult>(
      "GET",
      MACHINES_BY_RESOURCE_GROUP_PATH,
      resourceGroupPath(params),
      { "api-version": params.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../machines/{name}` — retrieve a hybrid machine. */
  async getMachine(params: GetMachineParams, options: RequestOptions = {}): Promise<Machine> {
    return this.request<Machine>(
      "GET",
      MACHINE_PATH,
      machinePath(params),
      { "api-version": params.apiVersion, "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../machines/{name}` — create or update a hybrid machine identity. */
  async createOrUpdateMachine(params: MachineBodyParams, options: RequestOptions = {}): Promise<Machine> {
    return this.request<Machine>(
      "PUT",
      MACHINE_PATH,
      machinePath(params),
      { "api-version": params.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../machines/{name}` — update a hybrid machine. */
  async updateMachine(params: MachineUpdateBodyParams, options: RequestOptions = {}): Promise<Machine> {
    return this.request<Machine>(
      "PATCH",
      MACHINE_PATH,
      machinePath(params),
      { "api-version": params.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../machines/{name}` — remove a hybrid machine identity. */
  async deleteMachine(params: MachineScope, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      MACHINE_PATH,
      machinePath(params),
      { "api-version": params.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../machines/{name}/reconnect` — reconnect a hybrid machine to its identity. */
  async reconnectMachine(params: MachineReconnectParams, options: RequestOptions = {}): Promise<Machine> {
    return this.request<Machine>(
      "POST",
      MACHINE_RECONNECT_PATH,
      machinePath(params),
      { "api-version": params.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../machines/{name}/extensions` — list the extensions of a machine. */
  async listMachineExtensions(
    params: ListMachineExtensionsParams,
    options: RequestOptions = {}
  ): Promise<MachineExtensionsListResult> {
    return this.request<MachineExtensionsListResult>(
      "GET",
      MACHINE_EXTENSIONS_PATH,
      machinePath(params),
      { "api-version": params.apiVersion, "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `GET .../machines/{name}/extensions/{extensionName}` — get an extension. */
  async getMachineExtension(
    params: MachineExtensionScope,
    options: RequestOptions = {}
  ): Promise<MachineExtension> {
    return this.request<MachineExtension>(
      "GET",
      MACHINE_EXTENSION_PATH,
      extensionPath(params),
      { "api-version": params.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../machines/{name}/extensions/{extensionName}` — create or update an extension. */
  async createOrUpdateMachineExtension(
    params: MachineExtensionBodyParams,
    options: RequestOptions = {}
  ): Promise<MachineExtension> {
    return this.request<MachineExtension>(
      "PUT",
      MACHINE_EXTENSION_PATH,
      extensionPath(params),
      { "api-version": params.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../machines/{name}/extensions/{extensionName}` — update an extension. */
  async updateMachineExtension(
    params: MachineExtensionUpdateParams,
    options: RequestOptions = {}
  ): Promise<MachineExtension> {
    return this.request<MachineExtension>(
      "PATCH",
      MACHINE_EXTENSION_PATH,
      extensionPath(params),
      { "api-version": params.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../machines/{name}/extensions/{extensionName}` — delete an extension. */
  async deleteMachineExtension(
    params: MachineExtensionScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      MACHINE_EXTENSION_PATH,
      extensionPath(params),
      { "api-version": params.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathParams);
    const version = query["api-version"] ?? this.apiVersion;
    const url = this.buildUrl(path, { ...query, "api-version": version });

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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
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
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
