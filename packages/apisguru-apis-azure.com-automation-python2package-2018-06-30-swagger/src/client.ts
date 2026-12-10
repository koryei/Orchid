/**
 * Zero-dependency TypeScript SDK for the Azure Automation Python2Package
 * Resource Provider
 * (`apisguru-apis-azure.com-automation-python2package-2018-06-30-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/python2Packages";

const PACKAGE_PATH = `${BASE_PATH}/{packageName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BASE_PATH, operationId: "Python2Package_ListByAutomationAccount" },
  { method: "DELETE", path: PACKAGE_PATH, operationId: "Python2Package_Delete" },
  { method: "GET", path: PACKAGE_PATH, operationId: "Python2Package_Get" },
  { method: "PATCH", path: PACKAGE_PATH, operationId: "Python2Package_Update" },
  { method: "PUT", path: PACKAGE_PATH, operationId: "Python2Package_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning states of an Automation module. */
export type ModuleProvisioningState =
  | "Created"
  | "Creating"
  | "StartingImportModuleRunbook"
  | "RunningImportModuleRunbook"
  | "ContentRetrieved"
  | "ContentDownloaded"
  | "ContentValidated"
  | "ConnectionTypeImported"
  | "ContentStored"
  | "ModuleDataStored"
  | "ActivitiesStored"
  | "ModuleImportRunbookComplete"
  | "Succeeded"
  | "Failed"
  | "Cancelled"
  | "Updating";

/** Definition of the runbook property type. */
export interface ContentHash {
  readonly algorithm: string;
  readonly value: string;
}

/** Definition of the content link. */
export interface ContentLink {
  readonly contentHash?: ContentHash;
  readonly uri?: string;
  readonly version?: string;
}

/** Definition of the module error info type. */
export interface ModuleErrorInfo {
  readonly code?: string;
  readonly message?: string;
}

/** Definition of the module property type. */
export interface ModuleProperties {
  readonly activityCount?: number;
  readonly contentLink?: ContentLink;
  readonly creationTime?: string;
  readonly description?: string;
  readonly error?: ModuleErrorInfo;
  readonly isComposite?: boolean;
  readonly isGlobal?: boolean;
  readonly lastModifiedTime?: string;
  readonly provisioningState?: ModuleProvisioningState;
  readonly sizeInBytes?: number;
  readonly version?: string;
}

/** Definition of the module type. */
export interface Module {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ModuleProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The response model for the list module operation. */
export interface ModuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly Module[];
}

/** The parameters supplied to the create or update module properties. */
export interface PythonPackageCreateProperties {
  readonly contentLink: ContentLink;
}

/** The parameters supplied to the create or update module operation. */
export interface PythonPackageCreateParameters {
  readonly properties: PythonPackageCreateProperties;
  readonly tags?: Record<string, string>;
}

/** The parameters supplied to the update module operation. */
export interface PythonPackageUpdateParameters {
  readonly tags?: Record<string, string>;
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
  signal?: AbortSignal;
}

/** Path parameters shared by every Python2Package operation. */
export interface AccountParams {
  /** Name of an Azure Resource group. */
  resourceGroupName: string;
  /** The name of the automation account. */
  automationAccountName: string;
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client Api Version. */
  apiVersion?: string;
}

/** Parameters for the per-package operations. */
export interface PackageParams extends AccountParams {
  /** The python package name. */
  packageName: string;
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
const DEFAULT_API_VERSION = "2018-06-30";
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

function accountPath(params: AccountParams): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Automation/automationAccounts" +
    `/${encodeSegment(params.automationAccountName, "automationAccountName")}` +
    "/python2Packages"
  );
}

function packagePath(params: PackageParams): string {
  return `${accountPath(params)}/${encodeSegment(params.packageName, "packageName")}`;
}

/**
 * Typed client for the Azure Automation Python2Package Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const packages = await client.listByAutomationAccount({ ... });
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

  /** `GET .../python2Packages` — retrieve a list of python 2 packages. */
  async listByAutomationAccount(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<ModuleListResult> {
    return this.request<ModuleListResult>(
      "GET",
      accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../python2Packages/{packageName}` — retrieve a python 2 package by name. */
  async get(params: PackageParams, options: RequestOptions = {}): Promise<Module> {
    return this.request<Module>(
      "GET",
      packagePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../python2Packages/{packageName}` — create or update a python 2 package. */
  async createOrUpdate(
    params: PackageParams,
    body: PythonPackageCreateParameters,
    options: RequestOptions = {}
  ): Promise<Module> {
    return this.request<Module>(
      "PUT",
      packagePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../python2Packages/{packageName}` — update a python 2 package. */
  async update(
    params: PackageParams,
    body: PythonPackageUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Module> {
    return this.request<Module>(
      "PATCH",
      packagePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../python2Packages/{packageName}` — delete a python 2 package by name. */
  async delete(params: PackageParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      packagePath(params),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
