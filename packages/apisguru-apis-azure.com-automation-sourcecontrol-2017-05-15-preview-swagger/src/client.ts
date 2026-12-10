/**
 * Zero-dependency TypeScript SDK for the Azure Automation Source Control API
 * (`apisguru-apis-azure.com-automation-sourcecontrol-2017-05-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SOURCE_CONTROLS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls";
const SOURCE_CONTROL_PATH = `${SOURCE_CONTROLS_PATH}/{sourceControlName}`;

/** 100% of the operations defined in the Source Control OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SOURCE_CONTROLS_PATH, operationId: "SourceControl_ListByAutomationAccount" },
  { method: "DELETE", path: SOURCE_CONTROL_PATH, operationId: "SourceControl_Delete" },
  { method: "GET", path: SOURCE_CONTROL_PATH, operationId: "SourceControl_Get" },
  { method: "PATCH", path: SOURCE_CONTROL_PATH, operationId: "SourceControl_Update" },
  { method: "PUT", path: SOURCE_CONTROL_PATH, operationId: "SourceControl_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of the source control repository. */
export type SourceType = "VsoGit" | "VsoTfvc" | "GitHub";

/** The type of the stored security token. */
export type TokenType = "PersonalAccessToken" | "Oauth";

/** Security token used by a source control to authenticate against the repository. */
export interface SourceControlSecurityTokenProperties {
  /** The access token. */
  readonly accessToken?: string;
  /** The refresh token. */
  readonly refreshToken?: string;
  /** The token type. Must be either PersonalAccessToken or Oauth. */
  readonly tokenType?: TokenType;
}

/** Read-only properties of a source control. */
export interface SourceControlProperties {
  /** The auto sync of the source control. Default is false. */
  readonly autoSync?: boolean;
  /** The repo branch of the source control. Include branch as empty string for VsoTfvc. */
  readonly branch?: string;
  /** The creation time. */
  readonly creationTime?: string;
  /** The description. */
  readonly description?: string;
  /** The folder path of the source control. */
  readonly folderPath?: string;
  /** The last modified time. */
  readonly lastModifiedTime?: string;
  /** The auto publish of the source control. Default is true. */
  readonly publishRunbook?: boolean;
  /** The repo url of the source control. */
  readonly repoUrl?: string;
  /** The source type. Must be one of VsoGit, VsoTfvc, GitHub. */
  readonly sourceType?: SourceType;
}

/** Definition of a source control resource. */
export interface SourceControl {
  /** Fully qualified resource Id for the resource. */
  readonly id?: string;
  /** The name of the resource. */
  readonly name?: string;
  /** The type of the resource. */
  readonly type?: string;
  /** The properties of the source control. */
  readonly properties?: SourceControlProperties;
}

/** The response model for the list source controls operation. */
export interface SourceControlListResult {
  /** The next link. */
  readonly nextLink?: string;
  /** The list of source controls. */
  readonly value?: readonly SourceControl[];
}

/** Properties supplied when creating or updating a source control. */
export interface SourceControlCreateOrUpdateProperties {
  /** The auto async of the source control. Default is false. */
  readonly autoSync?: boolean;
  /** The repo branch of the source control. Include branch as empty string for VsoTfvc. */
  readonly branch?: string;
  /** The user description of the source control. */
  readonly description?: string;
  /** The folder path of the source control. Path must be relative. */
  readonly folderPath?: string;
  /** The auto publish of the source control. Default is true. */
  readonly publishRunbook?: boolean;
  /** The repo url of the source control. */
  readonly repoUrl?: string;
  /** The authorization token for the repo of the source control. */
  readonly securityToken?: SourceControlSecurityTokenProperties;
  /** The source type. Must be one of VsoGit, VsoTfvc, GitHub, case sensitive. */
  readonly sourceType?: SourceType;
}

/** The parameters supplied to the create or update source control operation. */
export interface SourceControlCreateOrUpdateParameters {
  /** The properties of the create source control operation. */
  readonly properties: SourceControlCreateOrUpdateProperties;
}

/** Properties supplied when updating a source control. */
export interface SourceControlUpdateProperties {
  /** The auto sync of the source control. Default is false. */
  readonly autoSync?: boolean;
  /** The repo branch of the source control. */
  readonly branch?: string;
  /** The user description of the source control. */
  readonly description?: string;
  /** The folder path of the source control. Path must be relative. */
  readonly folderPath?: string;
  /** The auto publish of the source control. Default is true. */
  readonly publishRunbook?: boolean;
  /** The authorization token for the repo of the source control. */
  readonly securityToken?: SourceControlSecurityTokenProperties;
}

/** The parameters supplied to the update source control operation. */
export interface SourceControlUpdateParameters {
  /** The properties of the update source control. */
  readonly properties?: SourceControlUpdateProperties;
}

/** Error payload returned by the Automation service on failure. */
export interface AutomationErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message indicating why the operation failed. */
  readonly message?: string;
}

/** Constructor options for {@link SourceControlClient}. */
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

/** Path parameters shared by every source control operation. */
export interface SourceControlScopeParams {
  /** Gets subscription credentials which uniquely identify a Microsoft Azure subscription. */
  readonly subscriptionId: string;
  /** Name of an Azure Resource group. */
  readonly resourceGroupName: string;
  /** The name of the automation account. */
  readonly automationAccountName: string;
}

/** Parameters accepted by {@link SourceControlClient.listByAutomationAccount}. */
export interface ListSourceControlsParams extends SourceControlScopeParams {
  /** The filter to apply on the operation. */
  readonly filter?: string;
}

/** Parameters accepted by {@link SourceControlClient.get}, {@link SourceControlClient.delete}. */
export interface SourceControlNameParams extends SourceControlScopeParams {
  /** The name of the source control. */
  readonly sourceControlName: string;
}

/** Parameters accepted by {@link SourceControlClient.createOrUpdate}. */
export interface CreateOrUpdateSourceControlParams extends SourceControlNameParams {
  /** The parameters supplied to the create or update source control operation. */
  readonly body: SourceControlCreateOrUpdateParameters;
}

/** Parameters accepted by {@link SourceControlClient.update}. */
export interface UpdateSourceControlParams extends SourceControlNameParams {
  /** The parameters supplied to the update source control operation. */
  readonly body: SourceControlUpdateParameters;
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

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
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
 * Typed client for the Azure Automation source control API.
 *
 * @example
 * const client = new SourceControlClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listByAutomationAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 * });
 */
export class SourceControlClient {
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

  /**
   * `GET .../sourceControls` - retrieve a list of source controls.
   */
  async listByAutomationAccount(
    params: ListSourceControlsParams,
    options: RequestOptions = {}
  ): Promise<SourceControlListResult> {
    const path = fillPath(SOURCE_CONTROLS_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
    });
    return this.send<SourceControlListResult>("GET", path, {
      query: { $filter: params.filter },
      signal: options.signal,
    });
  }

  /**
   * `GET .../sourceControls/{sourceControlName}` - retrieve one source control.
   */
  async get(params: SourceControlNameParams, options: RequestOptions = {}): Promise<SourceControl> {
    return this.send<SourceControl>("GET", this.sourceControlPath(params), { signal: options.signal });
  }

  /**
   * `PUT .../sourceControls/{sourceControlName}` - create or update a source control.
   */
  async createOrUpdate(
    params: CreateOrUpdateSourceControlParams,
    options: RequestOptions = {}
  ): Promise<SourceControl> {
    return this.send<SourceControl>("PUT", this.sourceControlPath(params), {
      body: params.body,
      signal: options.signal,
    });
  }

  /**
   * `PATCH .../sourceControls/{sourceControlName}` - update a source control.
   */
  async update(params: UpdateSourceControlParams, options: RequestOptions = {}): Promise<SourceControl> {
    return this.send<SourceControl>("PATCH", this.sourceControlPath(params), {
      body: params.body,
      signal: options.signal,
    });
  }

  /**
   * `DELETE .../sourceControls/{sourceControlName}` - delete a source control.
   */
  async delete(params: SourceControlNameParams, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", this.sourceControlPath(params), { signal: options.signal });
  }

  private sourceControlPath(params: SourceControlNameParams): string {
    return fillPath(SOURCE_CONTROL_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      automationAccountName: params.automationAccountName,
      sourceControlName: params.sourceControlName,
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
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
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

/** Convenience factory mirroring `new SourceControlClient(options)`. */
export function createClient(options: ClientOptions = {}): SourceControlClient {
  return new SourceControlClient(options);
}
