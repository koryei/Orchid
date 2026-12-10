/**
 * Zero-dependency TypeScript SDK for the Azure Run Commands API
 * (`apisguru-apis-azure.com-compute-runcommands-2018-10-01-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Client API version of the Run Commands service. */
export const API_VERSION = "2018-10-01";

/** Default service root taken from the `servers` block of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

const LIST_RUN_COMMANDS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands";
const GET_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}";
const SCALE_SET_VM_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand";
const VM_RUN_COMMAND_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_RUN_COMMANDS_PATH, operationId: "VirtualMachineRunCommands_List" },
  { method: "GET", path: GET_RUN_COMMAND_PATH, operationId: "VirtualMachineRunCommands_Get" },
  { method: "POST", path: SCALE_SET_VM_RUN_COMMAND_PATH, operationId: "VirtualMachineScaleSetVMs_RunCommand" },
  { method: "POST", path: VM_RUN_COMMAND_PATH, operationId: "VirtualMachines_RunCommand" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system types supported by run commands. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Level codes of an instance view status entry. */
export type StatusLevelTypes = "Info" | "Warning" | "Error";

/** Describes the metadata of a run command. */
export interface RunCommandDocumentBase {
  readonly $schema: string;
  readonly id: string;
  readonly osType?: OperatingSystemTypes;
  readonly label: string;
  readonly description: string;
}

/** Describes one parameter used by a run command script. */
export interface RunCommandParameterDefinition {
  readonly name: string;
  readonly type: string;
  readonly defaultValue?: string;
  readonly required?: boolean;
}

/** Describes the properties of a run command, including its script. */
export interface RunCommandDocument extends RunCommandDocumentBase {
  readonly script: readonly string[];
  readonly parameters?: readonly RunCommandParameterDefinition[];
}

/** Describes one parameter value supplied to a run command. */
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
  readonly level?: StatusLevelTypes;
  readonly message?: string;
  readonly time?: string;
}

/** Result of a completed run command operation. */
export interface RunCommandResult {
  readonly value?: readonly InstanceViewStatus[];
}

/** Result of a run command accepted for long-running processing (`202`). */
export interface RunCommandAccepted {
  readonly accepted: true;
  readonly location?: string;
  readonly value: readonly InstanceViewStatus[];
}

/** Either an immediate result or an accepted long-running operation. */
export type RunCommandResponse = RunCommandResult | RunCommandAccepted;

/** The List Virtual Machine operation response. */
export interface RunCommandListResult {
  readonly value: readonly RunCommandDocumentBase[];
  readonly nextLink?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service root, defaults to `https://management.azure.com`. */
  readonly baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Supplies the `Authorization` header (Azure AD bearer token). */
  readonly getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Parameters of `VirtualMachineRunCommands_List`. */
export interface ListRunCommandsParams {
  readonly subscriptionId: string;
  readonly location: string;
}

/** Parameters of `VirtualMachineRunCommands_Get`. */
export interface GetRunCommandParams {
  readonly subscriptionId: string;
  readonly location: string;
  readonly commandId: string;
}

/** Parameters of `VirtualMachineScaleSetVMs_RunCommand`. */
export interface ScaleSetVmRunCommandParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vmScaleSetName: string;
  readonly instanceId: string;
  readonly body: RunCommandInput;
}

/** Parameters of `VirtualMachines_RunCommand`. */
export interface VmRunCommandParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly vmName: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface HttpResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly body: unknown;
}

interface CallRequest {
  readonly pathParams?: Record<string, string | number | boolean>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/** Rejects header values containing CRLF sequences (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects path parameters that could escape the path segment (traversal). */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Builds a same-origin URL for a path template plus path/query parameters. */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Record<string, string | number | boolean> = {},
  query: Record<string, QueryValue> = {}
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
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

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asOsType(value: unknown): OperatingSystemTypes | undefined {
  return value === "Windows" || value === "Linux" ? value : undefined;
}

function asLevel(value: unknown): StatusLevelTypes | undefined {
  return value === "Info" || value === "Warning" || value === "Error" ? value : undefined;
}

function asDocumentBase(raw: unknown): RunCommandDocumentBase {
  const record = asRecord(raw);
  return {
    $schema: asString(record.$schema),
    id: asString(record.id),
    osType: asOsType(record.osType),
    label: asString(record.label),
    description: asString(record.description),
  };
}

function asParameterDefinition(raw: unknown): RunCommandParameterDefinition {
  const record = asRecord(raw);
  const defaultValue = typeof record.defaultValue === "string" ? record.defaultValue : undefined;
  const required = typeof record.required === "boolean" ? record.required : undefined;
  return { name: asString(record.name), type: asString(record.type), defaultValue, required };
}

function asInstanceViewStatus(raw: unknown): InstanceViewStatus {
  const record = asRecord(raw);
  return {
    code: typeof record.code === "string" ? record.code : undefined,
    displayStatus: typeof record.displayStatus === "string" ? record.displayStatus : undefined,
    level: asLevel(record.level),
    message: typeof record.message === "string" ? record.message : undefined,
    time: typeof record.time === "string" ? record.time : undefined,
  };
}

function asRunCommandListResult(raw: unknown): RunCommandListResult {
  const record = asRecord(raw);
  const value = Array.isArray(record.value) ? record.value.map(asDocumentBase) : [];
  const nextLink = typeof record.nextLink === "string" ? record.nextLink : undefined;
  return nextLink === undefined ? { value } : { value, nextLink };
}

function asRunCommandDocument(raw: unknown): RunCommandDocument {
  const record = asRecord(raw);
  const base = asDocumentBase(raw);
  const script = Array.isArray(record.script) ? record.script.filter((line): line is string => typeof line === "string") : [];
  const parameters = Array.isArray(record.parameters) ? record.parameters.map(asParameterDefinition) : undefined;
  return parameters === undefined ? { ...base, script } : { ...base, script, parameters };
}

function asRunCommandResult(raw: unknown): RunCommandResult {
  const record = asRecord(raw);
  return Array.isArray(record.value) ? { value: record.value.map(asInstanceViewStatus) } : {};
}

function asRunCommandResponse(response: HttpResponse): RunCommandResponse {
  if (response.status === 202) {
    const location = response.headers.get("Location") ?? undefined;
    const result = asRunCommandResult(response.body);
    return { accepted: true, location, value: result.value ?? [] };
  }
  return asRunCommandResult(response.body);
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Run Commands API.
 *
 * @example
 * const client = new OrchidClient({ getAuthHeader: () => `Bearer ${token}` });
 * const commands = await client.listRunCommands({ subscriptionId, location: "eastus" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader: (() => string | undefined | Promise<string | undefined>) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams: Record<string, string | number | boolean> = {}, query: Record<string, QueryValue> = {}): URL {
    return buildUrl(this.baseUrl, pathTemplate, pathParams, query);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands` */
  async listRunCommands(params: ListRunCommandsParams, options: RequestOptions = {}): Promise<RunCommandListResult> {
    const response = await this.call(
      "GET",
      LIST_RUN_COMMANDS_PATH,
      { pathParams: { subscriptionId: params.subscriptionId, location: params.location } },
      options
    );
    return asRunCommandListResult(response.body);
  }

  /** Follows the `nextLink` of a paged run command listing. */
  async listRunCommandsNext(nextLink: string, options: RequestOptions = {}): Promise<RunCommandListResult> {
    const response = await this.dispatch("GET", this.resolveServerUrl(nextLink), undefined, options);
    return asRunCommandListResult(response.body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}` */
  async getRunCommand(params: GetRunCommandParams, options: RequestOptions = {}): Promise<RunCommandDocument> {
    const response = await this.call(
      "GET",
      GET_RUN_COMMAND_PATH,
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          location: params.location,
          commandId: params.commandId,
        },
      },
      options
    );
    return asRunCommandDocument(response.body);
  }

  /** `POST .../virtualMachineScaleSets/{vmScaleSetName}/virtualmachines/{instanceId}/runCommand` */
  async runCommandOnScaleSetVm(params: ScaleSetVmRunCommandParams, options: RequestOptions = {}): Promise<RunCommandResponse> {
    const response = await this.call(
      "POST",
      SCALE_SET_VM_RUN_COMMAND_PATH,
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          vmScaleSetName: params.vmScaleSetName,
          instanceId: params.instanceId,
        },
        body: params.body,
      },
      options
    );
    return asRunCommandResponse(response);
  }

  /** `POST .../virtualMachines/{vmName}/runCommand` */
  async runCommandOnVm(params: VmRunCommandParams, options: RequestOptions = {}): Promise<RunCommandResponse> {
    const response = await this.call(
      "POST",
      VM_RUN_COMMAND_PATH,
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          vmName: params.vmName,
        },
        body: params.body,
      },
      options
    );
    return asRunCommandResponse(response);
  }

  /** Polls the `Location` returned by an accepted run command operation. */
  async pollRunCommand(location: string, options: RequestOptions = {}): Promise<RunCommandResult> {
    const response = await this.dispatch("GET", this.resolveServerUrl(location), undefined, options);
    return asRunCommandResult(response.body);
  }

  /** Resolves a server-provided absolute URL, refusing cross-origin targets. */
  resolveServerUrl(target: string): URL {
    const base = new URL(this.baseUrl);
    const url = new URL(target, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async call(method: string, pathTemplate: string, request: CallRequest, options: RequestOptions): Promise<HttpResponse> {
    const url = this.buildUrl(pathTemplate, request.pathParams ?? {}, {
      "api-version": this.apiVersion,
      ...request.query,
    });
    return this.dispatch(method, url, request.body, options);
  }

  private async dispatch(method: string, url: URL, body: unknown, options: RequestOptions): Promise<HttpResponse> {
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
        if (this.getAuthHeader) {
          const auth = await this.getAuthHeader();
          if (auth) {
            headers.set("Authorization", sanitizeHeaderValue(auth));
          }
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, body: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${url.pathname}`);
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
