/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database Import/Export API
 * (`apisguru-apis-azure.com-sql-importexport-2014-04-01-swagger`).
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/export",
    operationId: "Databases_Export",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/extensions/{extensionName}",
    operationId: "Databases_CreateImportOperation",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/import",
    operationId: "Databases_Import",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The authentication type used against the SQL server. */
export type AuthenticationType = "SQL" | "ADPassword";

/** The kind of storage key supplied for the bacpac container. */
export type StorageKeyType = "StorageAccessKey" | "SharedAccessKey";

/** The import operation mode, always `Import`. */
export type ImportOperationMode = "Import";

/** Export database parameters. */
export interface ExportRequest {
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly authenticationType?: AuthenticationType;
  readonly storageKey: string;
  readonly storageKeyType: StorageKeyType;
  readonly storageUri: string;
}

/** Represents the properties for an import operation. */
export interface ImportExtensionProperties extends ExportRequest {
  readonly operationMode: ImportOperationMode;
}

/** Import database parameters for an existing database. */
export interface ImportExtensionRequest {
  readonly name?: string;
  readonly properties?: ImportExtensionProperties;
  readonly type?: string;
}

/** Import database parameters for a new database. */
export interface ImportRequest extends ExportRequest {
  readonly databaseName: string;
  readonly edition: string;
  readonly maxSizeBytes: string;
  readonly serviceObjectiveName: string;
}

/** Response for the Import/Export status operation. */
export interface ImportExportResponseProperties {
  readonly blobUri?: string;
  readonly databaseName?: string;
  readonly errorMessage?: string;
  readonly lastModifiedTime?: string;
  readonly queuedTime?: string;
  readonly requestId?: string;
  readonly requestType?: string;
  readonly serverName?: string;
  readonly status?: string;
}

/** Response for the Import/Export operation. */
export interface ImportExportResponse {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ImportExportResponseProperties;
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

/** Parameters identifying one database on one SQL server. */
export interface DatabaseParams {
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly databaseName: string;
}

/** Parameters identifying one database extension operation. */
export interface ExtensionParams extends DatabaseParams {
  readonly extensionName: string;
}

/** Parameters identifying one SQL server. */
export interface ServerParams {
  readonly resourceGroupName: string;
  readonly serverName: string;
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
const DEFAULT_API_VERSION = "2014-04-01";
const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Typed client for the Azure SQL Database Import/Export API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const result = await client.exportDatabase({ resourceGroupName, serverName, databaseName }, body);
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

  /** `POST .../databases/{databaseName}/export` — export a database to a bacpac. */
  async exportDatabase(
    params: DatabaseParams,
    body: ExportRequest,
    options: RequestOptions = {}
  ): Promise<ImportExportResponse | undefined> {
    return this.request<ImportExportResponse | undefined>(
      "POST",
      `${DATABASE_PATH}/export`,
      { ...params },
      body,
      options
    );
  }

  /** `PUT .../databases/{databaseName}/extensions/{extensionName}` — import a bacpac into an existing database. */
  async createImportOperation(
    params: ExtensionParams,
    body: ImportExtensionRequest,
    options: RequestOptions = {}
  ): Promise<ImportExportResponse | undefined> {
    return this.request<ImportExportResponse | undefined>(
      "PUT",
      `${DATABASE_PATH}/extensions/{extensionName}`,
      { ...params },
      body,
      options
    );
  }

  /** `POST .../servers/{serverName}/import` — import a bacpac into a new database. */
  async importDatabase(
    params: ServerParams,
    body: ImportRequest,
    options: RequestOptions = {}
  ): Promise<ImportExportResponse | undefined> {
    return this.request<ImportExportResponse | undefined>(
      "POST",
      `${SERVER_PATH}/import`,
      { ...params },
      body,
      options
    );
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
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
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
