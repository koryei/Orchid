/**
 * Zero-dependency TypeScript SDK for the Azure Automation Software Update
 * Configuration Machine Runs API
 * (`apisguru-apis-azure.com-automation-softwareupdateconfigurationmachinerun-2017-05-15-previe`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Software Update Configuration Machine Runs OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns",
    operationId: "SoftwareUpdateConfigurationMachineRuns_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns/{softwareUpdateConfigurationMachineRunId}",
    operationId: "SoftwareUpdateConfigurationMachineRuns_GetById",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Navigation link to the job created for a machine run. */
export interface JobNavigation {
  /** Id of the job associated with the software update configuration run. */
  readonly id?: string;
}

/** Navigation link to the software update configuration that triggered a run. */
export interface UpdateConfigurationNavigation {
  /** Name of the software update configuration triggered the run. */
  readonly name?: string;
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Software update configuration machine run properties. */
export interface UpdateConfigurationMachineRunProperties {
  /** Configured duration for the software update configuration run. */
  readonly configuredDuration?: string;
  /** Correlation id of the software update configuration machine run. */
  readonly correlationId?: string;
  /** Created-by property, which only appears in the response. */
  readonly createdBy?: string;
  /** Creation time of the resource, which only appears in the response. */
  readonly creationTime?: string;
  /** End time of the software update configuration machine run. */
  readonly endTime?: string | null;
  /** Error response of an operation failure. */
  readonly error?: AutomationErrorResponse;
  /** Navigation link to the associated job. */
  readonly job?: JobNavigation;
  /** Last-modified-by property, which only appears in the response. */
  readonly lastModifiedBy?: string;
  /** Last time the resource was modified, which only appears in the response. */
  readonly lastModifiedTime?: string;
  /** Operating system target of the software update configuration triggered this run. */
  readonly osType?: string;
  /** Navigation link to the triggering software update configuration. */
  readonly softwareUpdateConfiguration?: UpdateConfigurationNavigation;
  /** Source computer id of the software update configuration machine run. */
  readonly sourceComputerId?: string;
  /** Start time of the software update configuration machine run. */
  readonly startTime?: string;
  /** Status of the software update configuration machine run. */
  readonly status?: string;
  /** Name of the updated computer. */
  readonly targetComputer?: string;
  /** Type of the updated computer. */
  readonly targetComputerType?: string;
}

/** Software update configuration machine run model. */
export interface SoftwareUpdateConfigurationMachineRun {
  /** Resource Id of the software update configuration machine run. */
  readonly id?: string;
  /** Name of the software update configuration machine run. */
  readonly name?: string;
  /** Machine run properties. */
  readonly properties?: UpdateConfigurationMachineRunProperties;
}

/** Result of listing all software update configuration machine runs. */
export interface SoftwareUpdateConfigurationMachineRunListResult {
  /** Link to next page of results. */
  readonly nextLink?: string;
  /** Outer object returned when listing all machine runs. */
  readonly value?: readonly SoftwareUpdateConfigurationMachineRun[];
}

/** Constructor options for {@link SoftwareUpdateConfigurationMachineRunsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-05-15-preview`. */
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

/** Optional filters shared by the list operation. */
export interface ListMachineRunsFilters {
  /** OData filter, e.g. `properties/status eq 'Succeeded'`. */
  readonly filter?: string;
  /** Number of entries to skip before returning results. */
  readonly skip?: string;
  /** Maximum number of entries returned in the results collection. */
  readonly top?: string;
  /** Identifies this specific client request. */
  readonly clientRequestId?: string;
}

/** Parameters accepted by {@link SoftwareUpdateConfigurationMachineRunsClient.listMachineRuns}. */
export interface ListMachineRunsParams extends ListMachineRunsFilters {
  /** The Azure subscription ID. */
  readonly subscriptionId: string;
  /** Name of an Azure Resource group. */
  readonly resourceGroupName: string;
  /** The name of the automation account. */
  readonly automationAccountName: string;
}

/** Parameters accepted by {@link SoftwareUpdateConfigurationMachineRunsClient.getMachineRunById}. */
export interface GetMachineRunByIdParams {
  /** The Azure subscription ID. */
  readonly subscriptionId: string;
  /** Name of an Azure Resource group. */
  readonly resourceGroupName: string;
  /** The name of the automation account. */
  readonly automationAccountName: string;
  /** The Id of the software update configuration machine run. */
  readonly softwareUpdateConfigurationMachineRunId: string;
  /** Identifies this specific client request. */
  readonly clientRequestId?: string;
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
const DEFAULT_API_VERSION = "2017-05-15-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MACHINE_RUNS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns";
const MACHINE_RUN_BY_ID_PATH = `${MACHINE_RUNS_PATH}/{softwareUpdateConfigurationMachineRunId}`;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, QueryValue>;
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
 * Typed client for the Azure Automation software update configuration machine runs API.
 *
 * @example
 * const client = new SoftwareUpdateConfigurationMachineRunsClient({ token });
 * const runs = await client.listMachineRuns({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 *   filter: "properties/status eq 'Succeeded'",
 * });
 */
export class SoftwareUpdateConfigurationMachineRunsClient {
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
    const origin = new URL(this.baseUrl).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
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
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns`
   * - return list of software update configuration machine runs.
   */
  async listMachineRuns(
    params: ListMachineRunsParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfigurationMachineRunListResult> {
    const path = fillPath(MACHINE_RUNS_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    });
    return this.send<SoftwareUpdateConfigurationMachineRunListResult>("GET", path, {
      query: { $filter: params.filter, $skip: params.skip, $top: params.top },
      headers: { clientRequestId: params.clientRequestId },
      signal: options.signal,
    });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurationMachineRuns/{softwareUpdateConfigurationMachineRunId}`
   * - get a single software update configuration machine run by Id.
   */
  async getMachineRunById(
    params: GetMachineRunByIdParams,
    options: RequestOptions = {}
  ): Promise<SoftwareUpdateConfigurationMachineRun> {
    const path = fillPath(MACHINE_RUN_BY_ID_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      softwareUpdateConfigurationMachineRunId: params.softwareUpdateConfigurationMachineRunId,
    });
    return this.send<SoftwareUpdateConfigurationMachineRun>("GET", path, {
      headers: { clientRequestId: params.clientRequestId },
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value !== null && String(value).length > 0) {
            headers.set(key, sanitizeHeaderValue(String(value)));
          }
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new SoftwareUpdateConfigurationMachineRunsClient(options)`. */
export function createClient(options: ClientOptions = {}): SoftwareUpdateConfigurationMachineRunsClient {
  return new SoftwareUpdateConfigurationMachineRunsClient(options);
}
