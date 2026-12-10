/**
 * Zero-dependency TypeScript SDK for the Azure Hybrid Compute management API
 * (`apisguru-apis-azure.com-hybridcompute-hybridcompute-2019-03-18-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Hybrid Compute OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.HybridCompute/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines",
    operationId: "Machines_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
    operationId: "Machines_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
    operationId: "Machines_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
    operationId: "Machines_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
    operationId: "Machines_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
    operationId: "Machines_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect",
    operationId: "Machines_Reconnect",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The expand expression accepted by the get machine operation. */
export type InstanceViewTypes = "instanceView";

/** The status of a hybrid machine agent. */
export type StatusTypes = "Connected" | "Disconnected" | "Error";

/** Error details. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly details?: readonly ErrorDetail[];
}

/** Contains details when the response code indicates an error. */
export interface ErrorResponse {
  readonly error: ErrorDetail;
}

/** Managed identity assigned to the machine. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
}

/** Operating system settings of a hybrid machine. */
export interface OSProfile {
  readonly computerName?: string;
}

/** Describes the properties of a hybrid machine. */
export interface MachineProperties {
  readonly agentVersion?: string;
  readonly clientPublicKey?: string;
  readonly displayName?: string;
  readonly errorDetails?: readonly ErrorDetail[];
  readonly lastStatusChange?: string;
  readonly machineFqdn?: string;
  readonly osName?: string;
  readonly osProfile?: OSProfile;
  readonly osVersion?: string;
  readonly physicalLocation?: string;
  readonly provisioningState?: string;
  readonly status?: StatusTypes;
  readonly vmId?: string;
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Describes a hybrid machine. */
export interface Machine extends Omit<Resource, "location"> {
  readonly location?: string;
  readonly properties?: MachineProperties;
}

/** The List hybrid machine operation response. */
export interface MachineListResult {
  readonly nextLink?: string;
  readonly value: readonly Machine[];
}

/** Describes the ARM updatable properties of a hybrid machine. */
export interface MachineUpdateProperties {
  readonly physicalLocation?: string;
}

/** The Update Resource model definition. */
export interface UpdateResource {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Describes a hybrid machine update. */
export interface MachineUpdate extends UpdateResource {
  readonly identity?: Identity;
  readonly properties?: MachineUpdateProperties;
}

/** Describes the properties required to reconnect a hybrid machine. */
export interface MachineReconnectProperties {
  readonly clientPublicKey?: string;
  readonly vmId?: string;
}

/** Describes a hybrid machine reconnect. */
export interface MachineReconnect {
  readonly properties?: MachineReconnectProperties;
}

/** Describes the properties of a compute operation value display. */
export interface OperationValueDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Describes the properties of a compute operation value. */
export interface OperationValue {
  readonly display?: OperationValueDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** The List Compute Operation operation response. */
export interface OperationListResult {
  readonly value?: readonly OperationValue[];
}

/** Parameters accepted by {@link HybridComputeClient.getMachine}. */
export interface GetMachineParams {
  readonly expand?: InstanceViewTypes;
}

/** Constructor options for {@link HybridComputeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-18-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-03-18-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Hybrid Compute management API.
 *
 * @example
 * const client = new HybridComputeClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class HybridComputeClient {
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

  /** `GET /providers/Microsoft.HybridCompute/operations` - list every Hybrid Compute operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.HybridCompute/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines`. */
  async listMachinesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<MachineListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.HybridCompute/machines", {
      subscriptionId,
    });
    return this.send<MachineListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines`. */
  async listMachinesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<MachineListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines",
      { subscriptionId, resourceGroupName }
    );
    return this.send<MachineListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../machines/{name}` - retrieve the model or instance view of a hybrid machine. */
  async getMachine(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    params: GetMachineParams = {},
    options: RequestOptions = {}
  ): Promise<Machine> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    return this.send<Machine>("GET", path, { query: { "$expand": params.expand }, signal: options.signal });
  }

  /** `PUT .../machines/{name}` - create or update a hybrid machine resource identity. */
  async createOrUpdateMachine(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    body: Machine,
    options: RequestOptions = {}
  ): Promise<Machine> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    return this.send<Machine>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../machines/{name}` - update a hybrid machine. */
  async updateMachine(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    body: MachineUpdate,
    options: RequestOptions = {}
  ): Promise<Machine> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    return this.send<Machine>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../machines/{name}` - remove a hybrid machine identity in Azure. */
  async deleteMachine(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}",
      { subscriptionId, resourceGroupName, name }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../machines/{name}/reconnect` - reconnect a hybrid machine to its Azure identity. */
  async reconnectMachine(
    subscriptionId: string,
    resourceGroupName: string,
    name: string,
    body: MachineReconnect,
    options: RequestOptions = {}
  ): Promise<Machine> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HybridCompute/machines/{name}/reconnect",
      { subscriptionId, resourceGroupName, name }
    );
    return this.send<Machine>("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new HybridComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): HybridComputeClient {
  return new HybridComputeClient(options);
}
