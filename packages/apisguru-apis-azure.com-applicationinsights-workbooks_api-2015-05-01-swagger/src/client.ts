/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights Workbooks
 * management API (`apisguru-apis-azure.com-applicationinsights-workbooks_api-2015-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WORKBOOKS_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroup/{resourceGroupName}/providers/microsoft.insights/workbooks";
const WORKBOOK_ITEM_PATH = `${WORKBOOKS_COLLECTION_PATH}/{resourceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: WORKBOOKS_COLLECTION_PATH, operationId: "Workbooks_ListByResourceGroup" },
  { method: "DELETE", path: WORKBOOK_ITEM_PATH, operationId: "Workbooks_Delete" },
  { method: "GET", path: WORKBOOK_ITEM_PATH, operationId: "Workbooks_Get" },
  { method: "PATCH", path: WORKBOOK_ITEM_PATH, operationId: "Workbooks_Update" },
  { method: "PUT", path: WORKBOOK_ITEM_PATH, operationId: "Workbooks_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Category of workbook to return. */
export type CategoryType = "workbook" | "TSG" | "performance" | "retention";

/** Enum indicating if a workbook is owned by a user or shared between all users. */
export type SharedTypeKind = "shared" | "user";

/** An azure resource object. */
export interface WorkbookResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties that contain a workbook. */
export interface WorkbookProperties {
  readonly category: string;
  readonly kind: SharedTypeKind;
  readonly name: string;
  readonly serializedData: string;
  readonly userId: string;
  readonly workbookId: string;
  readonly sourceResourceId?: string;
  readonly tags?: readonly string[];
  readonly timeModified?: string;
  readonly version?: string;
}

/** An Application Insights workbook definition. */
export interface Workbook extends WorkbookResource {
  readonly kind?: SharedTypeKind;
  readonly properties?: WorkbookProperties;
}

/** Workbook list result. */
export interface WorkbooksListResult {
  readonly value?: readonly Workbook[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error message body that will indicate why the operation failed. */
export interface WorkbookError {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Contains a sourceId and workbook resource id to link two resources. */
export interface LinkProperties {
  readonly category?: string;
  readonly sourceId?: string;
  readonly targetId?: string;
}

/** Path parameters shared by every workbook operation. */
export interface WorkbookScope {
  /** The ID of the target subscription. */
  subscriptionId: string;
  /** The name of the resource group. The name is case insensitive. */
  resourceGroupName: string;
}

/** Path parameters for a single workbook operation. */
export interface WorkbookItemScope extends WorkbookScope {
  /** The name of the Application Insights component resource. */
  resourceName: string;
}

/** Query parameters for `Workbooks_ListByResourceGroup`. */
export interface ListWorkbooksQuery {
  /** Category of workbook to return. */
  category: CategoryType;
  /** Tags presents on each workbook returned. */
  tags?: readonly string[];
  /** Flag indicating whether or not to return the full content for each applicable workbook. */
  canFetchContent?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (default `2015-05-01`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject header values containing CRLF sequences (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a path parameter, rejecting traversal and separator characters. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("%2e") ||
    raw.includes("%2E") ||
    raw.includes("\r") ||
    raw.includes("\n")
  ) {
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
 * Typed client for the Azure Application Insights Workbooks management API.
 *
 * @example
 * const client = new OrchidClient();
 * const list = await client.listWorkbooksByResourceGroup(
 *   { subscriptionId: "subid", resourceGroupName: "rg" },
 *   { category: "workbook" }
 * );
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for an endpoint template and its path parameters. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string>,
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../workbooks` — get all Workbooks within a resource group and category. */
  async listWorkbooksByResourceGroup(
    scope: WorkbookScope,
    query: ListWorkbooksQuery,
    options: RequestOptions = {}
  ): Promise<WorkbooksListResult> {
    return this.request<WorkbooksListResult>(
      "GET",
      WORKBOOKS_COLLECTION_PATH,
      { subscriptionId: scope.subscriptionId, resourceGroupName: scope.resourceGroupName },
      undefined,
      {
        category: query.category,
        tags: query.tags ? query.tags.join(",") : undefined,
        canFetchContent: query.canFetchContent,
      },
      options
    );
  }

  /** `DELETE .../workbooks/{resourceName}` — delete a workbook. */
  async deleteWorkbook(scope: WorkbookItemScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", WORKBOOK_ITEM_PATH, itemPathParams(scope), undefined, {}, options);
  }

  /** `GET .../workbooks/{resourceName}` — get a single workbook by its resourceName. */
  async getWorkbook(scope: WorkbookItemScope, options: RequestOptions = {}): Promise<Workbook> {
    return this.request<Workbook>("GET", WORKBOOK_ITEM_PATH, itemPathParams(scope), undefined, {}, options);
  }

  /** `PATCH .../workbooks/{resourceName}` — update a workbook that has already been added. */
  async updateWorkbook(scope: WorkbookItemScope, body: Workbook, options: RequestOptions = {}): Promise<Workbook> {
    return this.request<Workbook>("PATCH", WORKBOOK_ITEM_PATH, itemPathParams(scope), body, {}, options);
  }

  /** `PUT .../workbooks/{resourceName}` — create a new workbook or replace an existing one. */
  async createOrUpdateWorkbook(
    scope: WorkbookItemScope,
    body: Workbook,
    options: RequestOptions = {}
  ): Promise<Workbook> {
    return this.request<Workbook>("PUT", WORKBOOK_ITEM_PATH, itemPathParams(scope), body, {}, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    body: unknown,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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

function itemPathParams(scope: WorkbookItemScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    resourceName: scope.resourceName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
