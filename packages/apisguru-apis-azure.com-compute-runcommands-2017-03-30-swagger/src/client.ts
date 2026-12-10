/**
 * Zero-dependency TypeScript SDK for the Azure Run Commands REST API (2017-03-30).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type OperatingSystemTypes = "Windows" | "Linux";

export interface RunCommandDocumentBase {
  $schema?: string;
  description?: string;
  id?: string;
  label?: string;
  osType?: OperatingSystemTypes;
}

export interface RunCommandParameterDefinition {
  defaultValue?: string;
  name?: string;
  required?: boolean;
  type?: string;
}

export interface RunCommandDocument extends RunCommandDocumentBase {
  parameters?: RunCommandParameterDefinition[];
  script?: string[];
}

export interface RunCommandInputParameter {
  name: string;
  value: string;
}

export interface RunCommandInput {
  commandId: string;
  parameters?: RunCommandInputParameter[];
  script?: string[];
}

export interface RunCommandListResult {
  nextLink?: string;
  value: RunCommandDocumentBase[];
}

export interface ApiErrorBase {
  code?: string;
  message?: string;
  target?: string;
}

export interface InnerError {
  errordetail?: string;
  exceptiontype?: string;
}

export interface ApiErrorResponse {
  code?: string;
  details?: ApiErrorBase[];
  innererror?: InnerError;
  message?: string;
  target?: string;
}

export interface OperationStatusResponse {
  endTime?: string;
  error?: ApiErrorResponse;
  name?: string;
  startTime?: string;
  status?: string;
}

export interface RunCommandResultProperties {
  output?: Record<string, unknown>;
}

export interface RunCommandResult extends OperationStatusResponse {
  properties?: RunCommandResultProperties;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ListRunCommandsParams extends SubscriptionScope {
  location: string;
}

export interface GetRunCommandParams extends SubscriptionScope {
  location: string;
  commandId: string;
}

export interface RunCommandOnVmParams extends SubscriptionScope {
  resourceGroupName: string;
  vmName: string;
  body: RunCommandInput;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
    operationId: "VirtualMachines_RunCommand",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-30";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RunCommandsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists all available run commands for a subscription in a location. */
  async listRunCommands(params: ListRunCommandsParams): Promise<RunCommandListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = requireValue("location", params.location);
    return this.request<RunCommandListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands", {
        subscriptionId,
        location,
      }),
      {}
    );
  }

  /** Gets a specific run command for a subscription in a location. */
  async getRunCommand(params: GetRunCommandParams): Promise<RunCommandDocument | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = requireValue("location", params.location);
    const commandId = requireValue("commandId", params.commandId);
    return this.request<RunCommandDocument | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}",
        { subscriptionId, location, commandId }
      ),
      {}
    );
  }

  /** Runs a command on the virtual machine. */
  async runCommandOnVm(params: RunCommandOnVmParams): Promise<RunCommandResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const vmName = requireValue("vmName", params.vmName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<RunCommandResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
        { subscriptionId, resourceGroupName, vmName }
      ),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): RunCommandsClient {
  return new RunCommandsClient(options);
}
