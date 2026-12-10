/**
 * Zero-dependency TypeScript SDK for the Azure Compute Run Commands API
 * (`apisguru-apis-azure.com-compute-runcommands-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the subscription wide run command catalogue. */
export const RUN_COMMANDS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands";

/** Path of one run command of the subscription wide catalogue. */
export const RUN_COMMAND_PATH = `${RUN_COMMANDS_PATH}/{commandId}`;

/** Path of the run command operation on a VM scale set instance. */
export const VMSS_VM_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand";

/** Path of the run command operation on a virtual machine. */
export const VM_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RUN_COMMANDS_PATH, operationId: "VirtualMachineRunCommands_List" },
  { method: "GET", path: RUN_COMMAND_PATH, operationId: "VirtualMachineRunCommands_Get" },
  {
    method: "POST",
    path: VMSS_VM_RUN_COMMAND_PATH,
    operationId: "VirtualMachineScaleSetVMs_RunCommand",
  },
  { method: "POST", path: VM_RUN_COMMAND_PATH, operationId: "VirtualMachines_RunCommand" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system types supported by a run command. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Level code of an instance view status. */
export type StatusLevelTypes = "Info" | "Warning" | "Error";

/** Describes the properties of a run command parameter. */
export interface RunCommandParameterDefinition {
  /** The run command parameter default value. */
  readonly defaultValue?: string;
  /** The run command parameter name. */
  readonly name: string;
  /** The run command parameter required. */
  readonly required?: boolean;
  /** The run command parameter type. */
  readonly type: string;
}

/** Describes the properties of a Run Command metadata. */
export interface RunCommandDocumentBase {
  /** The VM run command schema. */
  readonly $schema: string;
  /** The VM run command description. */
  readonly description: string;
  /** The VM run command id. */
  readonly id: string;
  /** The VM run command label. */
  readonly label: string;
  /** The Operating System type. */
  readonly osType: OperatingSystemTypes;
}

/** Describes the properties of a Run Command. */
export interface RunCommandDocument extends RunCommandDocumentBase {
  /** The parameters used by the script. */
  readonly parameters?: readonly RunCommandParameterDefinition[];
  /** The script to be executed. */
  readonly script: readonly string[];
}

/** The List Virtual Machine operation response. */
export interface RunCommandListResult {
  /** The uri to fetch the next page of run commands. */
  readonly nextLink?: string;
  /** The list of virtual machine run commands. */
  readonly value: readonly RunCommandDocumentBase[];
}

/** Describes the properties of a run command parameter supplied to a run command. */
export interface RunCommandInputParameter {
  /** The run command parameter name. */
  readonly name: string;
  /** The run command parameter value. */
  readonly value: string;
}

/** Capture Virtual Machine parameters. */
export interface RunCommandInput {
  /** The run command id. */
  readonly commandId: string;
  /** The run command parameters. */
  readonly parameters?: readonly RunCommandInputParameter[];
  /** Optional. The script to be executed. */
  readonly script?: readonly string[];
}

/** Instance view status. */
export interface InstanceViewStatus {
  /** The status code. */
  readonly code?: string;
  /** The short localizable label for the status. */
  readonly displayStatus?: string;
  /** The level code. */
  readonly level?: StatusLevelTypes;
  /** The detailed status message, including for alerts and error messages. */
  readonly message?: string;
  /** The time of the status. */
  readonly time?: string;
}

/** Result of a run command operation. */
export interface RunCommandResult {
  /** Run command operation response. */
  readonly value?: readonly InstanceViewStatus[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
}

/** Parameters shared by every run command operation. */
export interface SubscriptionParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Client Api Version. */
  readonly apiVersion?: string;
}

/** Parameters of the subscription wide run command catalogue. */
export interface RunCommandsListParams extends SubscriptionParams {
  /** The location upon which run commands is queried. */
  readonly location: string;
}

/** Parameters identifying one run command of the catalogue. */
export interface RunCommandGetParams extends RunCommandsListParams {
  /** The command id. */
  readonly commandId: string;
}

/** Parameters of a run command executed on a VM scale set instance. */
export interface VmssVmRunCommandParams extends SubscriptionParams {
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the VM scale set. */
  readonly vmScaleSetName: string;
  /** The instance ID of the virtual machine. */
  readonly instanceId: string;
  /** Parameters supplied to the Run command operation. */
  readonly body: RunCommandInput;
}

/** Parameters of a run command executed on a virtual machine. */
export interface VmRunCommandParams extends SubscriptionParams {
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the virtual machine. */
  readonly vmName: string;
  /** Parameters supplied to the Run command operation. */
  readonly body: RunCommandInput;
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
const DEFAULT_API_VERSION = "2019-03-01";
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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Compute Run Commands API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const commands = await client.virtualMachineRunCommandsList({ subscriptionId: "subid", location: "SoutheastAsia" });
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

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /** `GET ${RUN_COMMANDS_PATH}` (VirtualMachineRunCommands_List) — lists all available run commands for a subscription in a location. */
  async virtualMachineRunCommandsList(
    params: RunCommandsListParams,
    options: RequestOptions = {}
  ): Promise<RunCommandListResult> {
    const response = await this.request<RunCommandListResult>("GET", RUN_COMMANDS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, location: params.location },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `GET ${RUN_COMMAND_PATH}` (VirtualMachineRunCommands_Get) — gets specific run command for a subscription in a location. */
  async virtualMachineRunCommandsGet(
    params: RunCommandGetParams,
    options: RequestOptions = {}
  ): Promise<RunCommandDocument> {
    const response = await this.request<RunCommandDocument>("GET", RUN_COMMAND_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        location: params.location,
        commandId: params.commandId,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /** `POST ${VMSS_VM_RUN_COMMAND_PATH}` (VirtualMachineScaleSetVMs_RunCommand) — runs a command on a virtual machine in a VM scale set. */
  async virtualMachineScaleSetVMsRunCommand(
    params: VmssVmRunCommandParams,
    options: RequestOptions = {}
  ): Promise<RunCommandResult> {
    const response = await this.request<RunCommandResult>("POST", VMSS_VM_RUN_COMMAND_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        vmScaleSetName: params.vmScaleSetName,
        instanceId: params.instanceId,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  /** `POST ${VM_RUN_COMMAND_PATH}` (VirtualMachines_RunCommand) — runs a command on the VM. */
  async virtualMachinesRunCommand(
    params: VmRunCommandParams,
    options: RequestOptions = {}
  ): Promise<RunCommandResult> {
    const response = await this.request<RunCommandResult>("POST", VM_RUN_COMMAND_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        vmName: params.vmName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
