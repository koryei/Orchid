/**
 * Zero-dependency TypeScript SDK for the Azure Automation module service
 * (`apisguru-apis-azure.com-automation-module-2015-10-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}";
const MODULES_PATH = `${ACCOUNT_BASE}/modules`;
const MODULE_PATH = `${MODULES_PATH}/{moduleName}`;
const ACTIVITIES_PATH = `${MODULE_PATH}/activities`;
const ACTIVITY_PATH = `${ACTIVITIES_PATH}/{activityName}`;
const MODULE_OBJECT_TYPES_PATH = `${MODULE_PATH}/objectDataTypes/{typeName}/fields`;
const MODULE_TYPES_PATH = `${MODULE_PATH}/types/{typeName}/fields`;
const OBJECT_TYPES_PATH = `${ACCOUNT_BASE}/objectDataTypes/{typeName}/fields`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: MODULES_PATH, operationId: "Module_ListByAutomationAccount" },
  { method: "DELETE", path: MODULE_PATH, operationId: "Module_Delete" },
  { method: "GET", path: MODULE_PATH, operationId: "Module_Get" },
  { method: "PATCH", path: MODULE_PATH, operationId: "Module_Update" },
  { method: "PUT", path: MODULE_PATH, operationId: "Module_CreateOrUpdate" },
  { method: "GET", path: ACTIVITIES_PATH, operationId: "Activity_ListByModule" },
  { method: "GET", path: ACTIVITY_PATH, operationId: "Activity_Get" },
  { method: "GET", path: MODULE_OBJECT_TYPES_PATH, operationId: "ObjectDataTypes_ListFieldsByModuleAndType" },
  { method: "GET", path: MODULE_TYPES_PATH, operationId: "Fields_ListByType" },
  { method: "GET", path: OBJECT_TYPES_PATH, operationId: "ObjectDataTypes_ListFieldsByType" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Definition of the content hash of a runbook or module content payload. */
export interface ContentHash {
  readonly algorithm: string;
  readonly value: string;
}

/** Definition of a content link. */
export interface ContentLink {
  readonly uri?: string;
  readonly contentHash?: ContentHash;
  readonly version?: string;
}

/** Definition of the module error info type. */
export interface ModuleErrorInfo {
  readonly code?: string;
  readonly message?: string;
}

/** Provisioning states of a module. */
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
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly properties?: ModuleProperties;
}

/** The parameters supplied to the create or update module properties. */
export interface ModuleCreateOrUpdateProperties {
  readonly contentLink: ContentLink;
}

/** The parameters supplied to the create or update module operation. */
export interface ModuleCreateOrUpdateParameters {
  readonly name?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties: ModuleCreateOrUpdateProperties;
}

/** The parameters supplied to the update module properties. */
export interface ModuleUpdateProperties {
  readonly contentLink?: ContentLink;
}

/** The parameters supplied to the update module operation. */
export interface ModuleUpdateParameters {
  readonly name?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ModuleUpdateProperties;
}

/** The response model for the list module operation. */
export interface ModuleListResult {
  readonly value?: readonly Module[];
  readonly nextLink?: string;
}

/** Definition of the activity output type. */
export interface ActivityOutputType {
  readonly name?: string;
  readonly type?: string;
}

/** Definition of the activity parameter validation set. */
export interface ActivityParameterValidationSet {
  readonly memberValue?: string;
}

/** Definition of the activity parameter. */
export interface ActivityParameter {
  readonly name?: string;
  readonly type?: string;
  readonly isMandatory?: boolean;
  readonly isDynamic?: boolean;
  readonly position?: number;
  readonly valueFromPipeline?: boolean;
  readonly valueFromPipelineByPropertyName?: boolean;
  readonly valueFromRemainingArguments?: boolean;
  readonly description?: string;
  readonly validationSet?: readonly ActivityParameterValidationSet[];
}

/** Definition of the activity parameter set. */
export interface ActivityParameterSet {
  readonly name?: string;
  readonly parameters?: readonly ActivityParameter[];
}

/** Properties of the activity. */
export interface ActivityProperties {
  readonly definition?: string;
  readonly description?: string;
  readonly creationTime?: string;
  readonly lastModifiedTime?: string;
  readonly outputTypes?: readonly ActivityOutputType[];
  readonly parameterSets?: readonly ActivityParameterSet[];
}

/** Definition of the activity. */
export interface Activity {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ActivityProperties;
}

/** The response model for the list activity operation. */
export interface ActivityListResult {
  readonly value?: readonly Activity[];
  readonly nextLink?: string;
}

/** Information about a field of a type. */
export interface TypeField {
  readonly name?: string;
  readonly type?: string;
}

/** The response model for the list fields operation. */
export interface TypeFieldListResult {
  readonly value?: readonly TypeField[];
}

/** Error response of an operation failure. */
export interface AutomationErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters shared by every automation-account scoped route. */
export interface AccountParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly automationAccountName: string;
}

/** Parameters for the module entity routes. */
export interface ModuleParams extends AccountParams {
  readonly moduleName: string;
}

/** Parameters for the activity routes. */
export interface ActivityParams extends ModuleParams {
  readonly activityName: string;
}

/** Parameters for the module-scoped type field routes. */
export interface ModuleTypeParams extends ModuleParams {
  readonly typeName: string;
}

/** Parameters for the account-scoped type field routes. */
export interface TypeParams extends AccountParams {
  readonly typeName: string;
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
const DEFAULT_API_VERSION = "2015-10-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/** Reject header values containing CRLF sequences (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode a path parameter, rejecting traversal and separators. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function accountPathParams(params: AccountParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    automationAccountName: params.automationAccountName,
  };
}

function modulePathParams(params: ModuleParams): Record<string, PathValue> {
  return { ...accountPathParams(params), moduleName: params.moduleName };
}

/**
 * Typed client for the Azure Automation module service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const modules = await client.moduleListByAutomationAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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

  /** `GET .../modules` — retrieves a list of modules. */
  async moduleListByAutomationAccount(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<ModuleListResult> {
    return this.request<ModuleListResult>("GET", MODULES_PATH, {
      pathParams: accountPathParams(params),
      options,
    });
  }

  /** `DELETE .../modules/{moduleName}` — deletes the module by name. */
  async moduleDelete(params: ModuleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", MODULE_PATH, {
      pathParams: modulePathParams(params),
      options,
    });
  }

  /** `GET .../modules/{moduleName}` — retrieves the module identified by module name. */
  async moduleGet(params: ModuleParams, options: RequestOptions = {}): Promise<Module> {
    return this.request<Module>("GET", MODULE_PATH, {
      pathParams: modulePathParams(params),
      options,
    });
  }

  /** `PATCH .../modules/{moduleName}` — updates the module identified by module name. */
  async moduleUpdate(
    params: ModuleParams,
    body: ModuleUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Module> {
    return this.request<Module>("PATCH", MODULE_PATH, {
      pathParams: modulePathParams(params),
      body,
      options,
    });
  }

  /** `PUT .../modules/{moduleName}` — creates or updates the module identified by module name. */
  async moduleCreateOrUpdate(
    params: ModuleParams,
    body: ModuleCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Module> {
    return this.request<Module>("PUT", MODULE_PATH, {
      pathParams: modulePathParams(params),
      body,
      options,
    });
  }

  /** `GET .../modules/{moduleName}/activities` — retrieves a list of activities in the module. */
  async activityListByModule(params: ModuleParams, options: RequestOptions = {}): Promise<ActivityListResult> {
    return this.request<ActivityListResult>("GET", ACTIVITIES_PATH, {
      pathParams: modulePathParams(params),
      options,
    });
  }

  /** `GET .../modules/{moduleName}/activities/{activityName}` — retrieves one activity of a module. */
  async activityGet(params: ActivityParams, options: RequestOptions = {}): Promise<Activity> {
    return this.request<Activity>("GET", ACTIVITY_PATH, {
      pathParams: { ...modulePathParams(params), activityName: params.activityName },
      options,
    });
  }

  /** `GET .../modules/{moduleName}/objectDataTypes/{typeName}/fields` — lists fields of a module type. */
  async objectDataTypesListFieldsByModuleAndType(
    params: ModuleTypeParams,
    options: RequestOptions = {}
  ): Promise<TypeFieldListResult> {
    return this.request<TypeFieldListResult>("GET", MODULE_OBJECT_TYPES_PATH, {
      pathParams: { ...modulePathParams(params), typeName: params.typeName },
      options,
    });
  }

  /** `GET .../modules/{moduleName}/types/{typeName}/fields` — lists fields of a given type. */
  async fieldsListByType(params: ModuleTypeParams, options: RequestOptions = {}): Promise<TypeFieldListResult> {
    return this.request<TypeFieldListResult>("GET", MODULE_TYPES_PATH, {
      pathParams: { ...modulePathParams(params), typeName: params.typeName },
      options,
    });
  }

  /** `GET .../objectDataTypes/{typeName}/fields` — lists fields of a type across all modules. */
  async objectDataTypesListFieldsByType(
    params: TypeParams,
    options: RequestOptions = {}
  ): Promise<TypeFieldListResult> {
    return this.request<TypeFieldListResult>("GET", OBJECT_TYPES_PATH, {
      pathParams: { ...accountPathParams(params), typeName: params.typeName },
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
