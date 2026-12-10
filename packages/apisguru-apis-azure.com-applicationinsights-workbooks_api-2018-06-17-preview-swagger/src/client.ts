/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights Workbooks API
 * (`apisguru-apis-azure.com-applicationinsights-workbooks_api-2018-06-17-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WORKBOOKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks";
const WORKBOOK_PATH = `${WORKBOOKS_PATH}/{resourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: WORKBOOKS_PATH, operationId: "Workbooks_ListByResourceGroup" },
  { method: "DELETE", path: WORKBOOK_PATH, operationId: "Workbooks_Delete" },
  { method: "GET", path: WORKBOOK_PATH, operationId: "Workbooks_Get" },
  { method: "PATCH", path: WORKBOOK_PATH, operationId: "Workbooks_Update" },
  { method: "PUT", path: WORKBOOK_PATH, operationId: "Workbooks_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The kind of workbook. Choices are user and shared. */
export type SharedTypeKind = "user" | "shared";

/** Category of workbook to return. */
export type CategoryType = "workbook" | "TSG" | "performance" | "retention";

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly kind?: SharedTypeKind;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties that contain a workbook. */
export interface WorkbookProperties {
  readonly category: string;
  readonly displayName: string;
  readonly serializedData: string;
  readonly tags?: readonly string[];
  readonly timeModified?: string;
  readonly userId: string;
  readonly version?: string;
}

/** Properties that contain a workbook for PATCH operation. */
export interface WorkbookPropertiesUpdateParameters {
  readonly category?: string;
  readonly displayName?: string;
  readonly serializedData?: string;
  readonly tags?: readonly string[];
}

/** An Application Insights workbook definition. */
export interface Workbook extends Resource {
  readonly properties?: WorkbookProperties;
}

/** The parameters that can be provided when updating workbook properties. */
export interface WorkbookUpdateParameters {
  readonly kind?: SharedTypeKind;
  readonly properties?: WorkbookPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Workbook list result. */
export interface WorkbooksListResult {
  readonly value?: readonly Workbook[];
}

/** Error message body that will indicate why the operation failed. */
export interface WorkbookError {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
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

/** Parameters identifying one workbook. */
export interface WorkbookParams {
  readonly resourceGroupName: string;
  readonly resourceName: string;
  readonly sourceId?: string;
}

/** Query filters for the workbook listing operation. */
export interface ListWorkbooksQuery {
  readonly category: CategoryType | string;
  readonly tags?: readonly string[];
  readonly sourceId?: string;
  readonly canFetchContent?: boolean;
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
const DEFAULT_API_VERSION = "2018-06-17-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const RESOURCE_GROUP_PATTERN = /^[-\w.()]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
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

/**
 * Typed client for the Azure Application Insights Workbooks API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const workbooks = await client.listByResourceGroup("my-rg", { category: "workbook" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      if (key === "resourceGroupName" && !RESOURCE_GROUP_PATTERN.test(String(value))) {
        throw new Error(`Invalid resource group name: ${String(value)}`);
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

  /** `GET .../workbooks` — get all workbooks within a resource group and category. */
  async listByResourceGroup(
    resourceGroupName: string,
    query: ListWorkbooksQuery,
    options: RequestOptions = {}
  ): Promise<WorkbooksListResult> {
    return this.request<WorkbooksListResult>(
      "GET",
      WORKBOOKS_PATH,
      { resourceGroupName },
      undefined,
      options,
      {
        category: query.category,
        tags: query.tags && query.tags.length > 0 ? query.tags.join(",") : undefined,
        sourceId: query.sourceId,
        canFetchContent: query.canFetchContent,
      }
    );
  }

  /** `GET .../workbooks/{resourceName}` — get a single workbook by its resourceName. */
  async get(params: WorkbookParams, options: RequestOptions = {}): Promise<Workbook> {
    return this.request<Workbook>("GET", WORKBOOK_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../workbooks/{resourceName}` — create a new workbook. */
  async createOrUpdate(params: WorkbookParams, body: Workbook, options: RequestOptions = {}): Promise<Workbook> {
    return this.request<Workbook>("PUT", WORKBOOK_PATH, { ...params }, body, options, {
      sourceId: params.sourceId,
    });
  }

  /** `PATCH .../workbooks/{resourceName}` — update an existing workbook. */
  async update(
    params: WorkbookParams,
    body: WorkbookUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Workbook> {
    return this.request<Workbook>("PATCH", WORKBOOK_PATH, { ...params }, body, options, {
      sourceId: params.sourceId,
    });
  }

  /** `DELETE .../workbooks/{resourceName}` — delete a workbook. */
  async deleteWorkbook(params: WorkbookParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", WORKBOOK_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...extraQuery,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
