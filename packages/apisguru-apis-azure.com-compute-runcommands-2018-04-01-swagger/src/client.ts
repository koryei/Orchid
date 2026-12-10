/**
 * Zero-dependency TypeScript SDK for the Azure Compute Run Commands client
 * (`apisguru-apis-azure.com-compute-runcommands-2018-04-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands",
    operationId: "VirtualMachineRunCommands_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
    operationId: "VirtualMachineRunCommands_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand",
    operationId: "VirtualMachineScaleSetVMs_RunCommand",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
    operationId: "VirtualMachines_RunCommand",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Operating System type of a run command. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** The level code of an instance view status. */
export type StatusLevelTypes = "Info" | "Warning" | "Error";

/** Instance view status. */
export interface InstanceViewStatus {
  readonly code?: string;
  readonly displayStatus?: string;
  readonly level?: StatusLevelTypes;
  readonly message?: string;
  readonly time?: string;
}

/** Describes the properties of a run command parameter. */
export interface RunCommandParameterDefinition {
  readonly defaultValue?: string;
  readonly name: string;
  readonly required?: boolean;
  readonly type: string;
}

/** Describes the properties of a run command metadata. */
export interface RunCommandDocumentBase {
  readonly $schema: string;
  readonly description: string;
  readonly id: string;
  readonly label: string;
  readonly osType: OperatingSystemTypes;
}

/** Describes the properties of a run command. */
export interface RunCommandDocument extends RunCommandDocumentBase {
  readonly parameters?: readonly RunCommandParameterDefinition[];
  readonly script: readonly string[];
}

/** Describes the properties of a run command parameter supplied by the caller. */
export interface RunCommandInputParameter {
  readonly name: string;
  readonly value: string;
}

/** Capture Virtual Machine parameters. */
export interface RunCommandInput {
  readonly commandId: string;
  readonly parameters?: readonly RunCommandInputParameter[];
  readonly script?: readonly string[];
}

/** The List Virtual Machine operation response. */
export interface RunCommandListResult {
  readonly nextLink?: string;
  readonly value: readonly RunCommandDocumentBase[];
}

/** Run command operation response. */
export interface RunCommandResult {
  readonly value?: readonly InstanceViewStatus[];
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

/** Options accepted by `VirtualMachineRunCommands_List`. */
export interface VirtualMachineRunCommandsListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `VirtualMachineRunCommands_Get`. */
export interface VirtualMachineRunCommandsGetParams {
  subscriptionId: string;
  location: string;
  commandId: string;
  apiVersion?: string;
}

/** Options accepted by `VirtualMachineScaleSetVMs_RunCommand`. */
export interface VirtualMachineScaleSetVMsRunCommandParams {
  subscriptionId: string;
  resourceGroupName: string;
  vmScaleSetName: string;
  instanceId: string;
  body: RunCommandInput;
  apiVersion?: string;
}

/** Options accepted by `VirtualMachines_RunCommand`. */
export interface VirtualMachinesRunCommandParams {
  subscriptionId: string;
  resourceGroupName: string;
  vmName: string;
  body: RunCommandInput;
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
const DEFAULT_API_VERSION = "2018-04-01";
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
 * Typed client for the Azure Compute Run Commands API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const commands = await client.virtualMachineRunCommandsList({
 *   subscriptionId: "sub",
 *   location: "SoutheastAsia",
 * });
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands`
   * — lists all available run commands for a subscription in a location.
   */
  async virtualMachineRunCommandsList(
    params: VirtualMachineRunCommandsListParams,
    options: RequestOptions = {}
  ): Promise<RunCommandListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Compute/locations/${encodeSegment(params.location, "location")}/runCommands`;
    return this.request<RunCommandListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../locations/{location}/runCommands/{commandId}` — gets a specific run
   * command for a subscription in a location.
   */
  async virtualMachineRunCommandsGet(
    params: VirtualMachineRunCommandsGetParams,
    options: RequestOptions = {}
  ): Promise<RunCommandDocument> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Compute/locations/${encodeSegment(params.location, "location")}` +
      `/runCommands/${encodeSegment(params.commandId, "commandId")}`;
    return this.request<RunCommandDocument>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST .../virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand`
   * — runs a command on a virtual machine inside a VM scale set.
   */
  async virtualMachineScaleSetVMsRunCommand(
    params: VirtualMachineScaleSetVMsRunCommandParams,
    options: RequestOptions = {}
  ): Promise<RunCommandResult | undefined> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Compute/virtualMachineScaleSets/${encodeSegment(params.vmScaleSetName, "vmScaleSetName")}` +
      `/virtualmachines/${encodeSegment(params.instanceId, "instanceId")}/runCommand`;
    return this.request<RunCommandResult | undefined>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `POST .../virtualMachines/{vmName}/runCommand` — runs a command on the VM.
   */
  async virtualMachinesRunCommand(
    params: VirtualMachinesRunCommandParams,
    options: RequestOptions = {}
  ): Promise<RunCommandResult | undefined> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Compute/virtualMachines/${encodeSegment(params.vmName, "vmName")}/runCommand`;
    return this.request<RunCommandResult | undefined>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
