/**
 * Zero-dependency TypeScript SDK for the Azure Run Commands client
 * (`apisguru-apis-azure.com-compute-runcommands-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands";
const GET_PATH = `${LIST_PATH}/{commandId}`;
const SCALE_SET_RUN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute" +
  "/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand";
const VM_RUN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute" +
  "/virtualMachines/{vmName}/runCommand";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_PATH, operationId: "VirtualMachineRunCommands_List" },
  { method: "GET", path: GET_PATH, operationId: "VirtualMachineRunCommands_Get" },
  { method: "POST", path: SCALE_SET_RUN_PATH, operationId: "VirtualMachineScaleSetVMs_RunCommand" },
  { method: "POST", path: VM_RUN_PATH, operationId: "VirtualMachines_RunCommand" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system a run command targets. */
export type OperatingSystemType = "Windows" | "Linux";

/** Severity of an instance view status entry. */
export type StatusLevel = "Info" | "Warning" | "Error";

/** Describes the metadata of a run command. */
export interface RunCommandDocumentBase {
  readonly $schema: string;
  readonly description: string;
  readonly id: string;
  readonly label: string;
  readonly osType: OperatingSystemType;
}

/** Describes one parameter accepted by a run command script. */
export interface RunCommandParameterDefinition {
  readonly defaultValue?: string;
  readonly name: string;
  readonly required?: boolean;
  readonly type: string;
}

/** Describes the properties of a run command. */
export interface RunCommandDocument extends RunCommandDocumentBase {
  readonly parameters?: readonly RunCommandParameterDefinition[];
  readonly script: readonly string[];
}

/** The List run commands operation response. */
export interface RunCommandListResult {
  readonly nextLink?: string;
  readonly value: readonly RunCommandDocumentBase[];
}

/** One name/value parameter supplied to a run command script. */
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

/** Instance view status of a run command execution. */
export interface InstanceViewStatus {
  readonly code?: string;
  readonly displayStatus?: string;
  readonly level?: StatusLevel;
  readonly message?: string;
  readonly time?: string;
}

/** Run command operation response. */
export interface RunCommandResult {
  readonly value?: readonly InstanceViewStatus[];
}

/**
 * Returned when a run command was accepted (`202`) and keeps executing.
 * Poll the `location` header URL until the operation reports a final state.
 */
export interface RunCommandAccepted {
  readonly status: 202;
  readonly location: string | undefined;
  readonly retryAfterSeconds: number | undefined;
}

/** Outcome of a long-running run command invocation. */
export type RunCommandOutcome = RunCommandResult | RunCommandAccepted;

/** Narrows a {@link RunCommandOutcome} to the accepted (`202`) variant. */
export function isRunCommandAccepted(outcome: RunCommandOutcome): outcome is RunCommandAccepted {
  return "status" in outcome && outcome.status === 202;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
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
export interface RunCommandsListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `VirtualMachineRunCommands_Get`. */
export interface RunCommandsGetParams {
  subscriptionId: string;
  location: string;
  commandId: string;
  apiVersion?: string;
}

/** Options accepted by `VirtualMachineScaleSetVMs_RunCommand`. */
export interface ScaleSetRunCommandParams {
  subscriptionId: string;
  resourceGroupName: string;
  vmScaleSetName: string;
  instanceId: string;
  body: RunCommandInput;
  apiVersion?: string;
}

/** Options accepted by `VirtualMachines_RunCommand`. */
export interface VirtualMachineRunCommandParams {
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const LOCATION_PATTERN = /^[-\w.]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function checkLocation(location: string): string {
  if (!LOCATION_PATTERN.test(location)) {
    throw new Error(`Invalid location: ${location}`);
  }
  return location;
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

interface RawResponse<T> {
  readonly status: number;
  readonly data: T;
  readonly headers: Headers;
}

/**
 * Typed client for the Azure Run Commands client.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const commands = await client.runCommandsList({ subscriptionId, location: "SoutheastAsia" });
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not embed credentials (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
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
  async runCommandsList(params: RunCommandsListParams, options: RequestOptions = {}): Promise<RunCommandListResult> {
    const path = fillPath(LIST_PATH, {
      subscriptionId: params.subscriptionId,
      location: checkLocation(params.location),
    });
    const response = await this.send<RunCommandListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return response.data;
  }

  /**
   * `GET .../locations/{location}/runCommands/{commandId}` — gets a specific run
   * command for a subscription in a location.
   */
  async runCommandsGet(params: RunCommandsGetParams, options: RequestOptions = {}): Promise<RunCommandDocument> {
    const path = fillPath(GET_PATH, {
      subscriptionId: params.subscriptionId,
      location: checkLocation(params.location),
      commandId: params.commandId,
    });
    const response = await this.send<RunCommandDocument>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return response.data;
  }

  /**
   * `POST .../virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand`
   * — runs a command on a virtual machine in a VM scale set.
   */
  async virtualMachineScaleSetVmsRunCommand(
    params: ScaleSetRunCommandParams,
    options: RequestOptions = {}
  ): Promise<RunCommandOutcome> {
    const path = fillPath(SCALE_SET_RUN_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      vmScaleSetName: params.vmScaleSetName,
      instanceId: params.instanceId,
    });
    return this.runCommand(path, params.body, params.apiVersion, options);
  }

  /**
   * `POST .../virtualMachines/{vmName}/runCommand` — runs a command on the VM.
   */
  async virtualMachinesRunCommand(
    params: VirtualMachineRunCommandParams,
    options: RequestOptions = {}
  ): Promise<RunCommandOutcome> {
    const path = fillPath(VM_RUN_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      vmName: params.vmName,
    });
    return this.runCommand(path, params.body, params.apiVersion, options);
  }

  private async runCommand(
    path: string,
    body: RunCommandInput,
    apiVersion: string | undefined,
    options: RequestOptions
  ): Promise<RunCommandOutcome> {
    if (typeof body.commandId !== "string" || body.commandId.length === 0) {
      throw new Error("Missing required body field: commandId");
    }
    const response = await this.send<RunCommandResult>(
      "POST",
      path,
      { "api-version": apiVersion ?? this.apiVersion },
      body,
      options
    );
    if (response.status === 202) {
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      return {
        status: 202,
        location: response.headers.get("Location") ?? undefined,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
      };
    }
    return response.data;
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResponse<T>> {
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
          return { status: response.status, data: parsed as T, headers: response.headers };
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
