/**
 * Zero-dependency TypeScript SDK for the Azure Compute Run Commands API
 * (`apisguru-apis-azure.com-compute-runcommands-2017-12-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand",
    operationId: "VirtualMachines_RunCommand",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system types supported by a run command. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Describes the properties of a run command metadata. */
export interface RunCommandDocumentBase {
  $schema: string;
  id: string;
  osType: OperatingSystemTypes;
  label: string;
  description: string;
}

/** Describes the properties of a run command parameter. */
export interface RunCommandParameterDefinition {
  name: string;
  type: string;
  defaultValue?: string;
  required?: boolean;
}

/** Describes the properties of a run command. */
export interface RunCommandDocument extends RunCommandDocumentBase {
  script: string[];
  parameters?: RunCommandParameterDefinition[];
}

/** The List Virtual Machine operation response. */
export interface RunCommandListResult {
  value: RunCommandDocumentBase[];
  nextLink?: string;
}

/** Describes the properties of a run command parameter value. */
export interface RunCommandInputParameter {
  name: string;
  value: string;
}

/** Capture Virtual Machine parameters. */
export interface RunCommandInput {
  commandId: string;
  script?: string[];
  parameters?: RunCommandInputParameter[];
}

/** Api error base. */
export interface ApiErrorBase {
  code?: string;
  target?: string;
  message?: string;
}

/** Inner error details. */
export interface InnerError {
  exceptiontype?: string;
  errordetail?: string;
}

/** Api error payload returned by the service. */
export interface ApiErrorBody {
  code?: string;
  target?: string;
  message?: string;
  details?: ApiErrorBase[];
  innererror?: InnerError;
}

/** Operation status response. */
export interface OperationStatusResponse {
  readonly name?: string;
  readonly status?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  error?: ApiErrorBody;
}

/** Compute-specific operation properties, including output. */
export interface RunCommandResultProperties {
  output?: Record<string, unknown>;
}

/** Run command operation response. */
export interface RunCommandResult extends OperationStatusResponse {
  properties?: RunCommandResultProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2017-12-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Options accepted by `listRunCommands` (pageable list). */
export interface ListRunCommandsParams {
  subscriptionId?: string;
  location: string;
}

/** Options accepted by `getRunCommand`. */
export interface GetRunCommandParams {
  subscriptionId?: string;
  location: string;
  commandId: string;
}

/** Options accepted by `runCommandOnVirtualMachine`. */
export interface RunCommandOnVmParams {
  subscriptionId?: string;
  resourceGroupName: string;
  vmName: string;
  body: RunCommandInput;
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
const DEFAULT_API_VERSION = "2017-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const commands = await client.listRunCommands({ location: "SoutheastAsia" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands`. */
  async listRunCommands(params: ListRunCommandsParams, options: RequestOptions = {}): Promise<RunCommandListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<RunCommandListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Compute/locations/${encodeSegment(
        params.location
      )}/runCommands`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/runCommands/{commandId}`. */
  async getRunCommand(params: GetRunCommandParams, options: RequestOptions = {}): Promise<RunCommandDocument> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<RunCommandDocument>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.Compute/locations/${encodeSegment(
        params.location
      )}/runCommands/${encodeSegment(params.commandId)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/runCommand`. */
  async runCommandOnVirtualMachine(
    params: RunCommandOnVmParams,
    options: RequestOptions = {}
  ): Promise<RunCommandResult | undefined> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<RunCommandResult | undefined>(
      "POST",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        params.resourceGroupName
      )}/providers/Microsoft.Compute/virtualMachines/${encodeSegment(params.vmName)}/runCommand`,
      {},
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
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
