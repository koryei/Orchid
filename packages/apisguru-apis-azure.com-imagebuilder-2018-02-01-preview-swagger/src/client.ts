/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Machine Image Builder
 * API (`apisguru-apis-azure.com-imagebuilder-2018-02-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TEMPLATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}";

/** 100% of the operations defined in the Image Builder OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.VirtualMachineImages/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
    operationId: "VirtualMachineImageTemplate_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates",
    operationId: "VirtualMachineImageTemplate_ListByResourceGroup",
  },
  { method: "DELETE", path: TEMPLATES_PATH, operationId: "VirtualMachineImageTemplate_Delete" },
  { method: "GET", path: TEMPLATES_PATH, operationId: "VirtualMachineImageTemplate_Get" },
  { method: "PATCH", path: TEMPLATES_PATH, operationId: "VirtualMachineImageTemplate_Update" },
  { method: "PUT", path: TEMPLATES_PATH, operationId: "VirtualMachineImageTemplate_CreateOrUpdate" },
  { method: "POST", path: `${TEMPLATES_PATH}/run`, operationId: "VirtualMachineImageTemplate_run" },
  { method: "GET", path: `${TEMPLATES_PATH}/runOutputs`, operationId: "VirtualMachineImageTemplate_ListRunOutputs" },
  {
    method: "GET",
    path: `${TEMPLATES_PATH}/runOutputs/{runOutputName}`,
    operationId: "VirtualMachineImageTemplate_GetRunOutput",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base error shape returned by the Azure resource manager. */
export interface ApiErrorBase {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Inner error details. */
export interface InnerError {
  readonly errordetail?: string;
  readonly exceptiontype?: string;
}

/** Api error payload. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly details?: readonly ApiErrorBase[];
  readonly innererror?: InnerError;
  readonly message?: string;
  readonly target?: string;
}

/** A display description for one REST operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A REST API operation. */
export interface OperationEntity {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Provisioning state of the resource. */
export type ProvisioningState = "Creating" | "Succeeded" | "Failed" | "Deleting";

/** Error raised while provisioning an image template. */
export interface ProvisioningError {
  readonly message?: string;
  readonly provisioningErrorCode?: string;
}

/** Status of the last run of an image template. */
export interface ImageTemplateLastRunStatus {
  readonly endTime?: string;
  readonly message?: string;
  readonly runState?: string;
  readonly runSubState?: string;
  readonly startTime?: string;
}

/** Base image source of a template. */
export interface ImageTemplateSource {
  readonly type: string;
}

/** One customization step of a template. */
export interface ImageTemplateCustomizer {
  readonly name?: string;
  readonly type: string;
}

/** One distribution target of a template. */
export interface ImageTemplateDistributor {
  readonly artifactTags?: Readonly<Record<string, string>>;
  readonly runOutputName: string;
  readonly type: string;
}

/** Properties of an image template. */
export interface ImageTemplateProperties {
  readonly customize?: readonly ImageTemplateCustomizer[];
  readonly distribute: readonly ImageTemplateDistributor[];
  readonly lastRunStatus?: ImageTemplateLastRunStatus;
  readonly provisioningError?: ProvisioningError;
  readonly provisioningState?: ProvisioningState;
  readonly source: ImageTemplateSource;
}

/** Virtual machine image template. */
export interface ImageTemplate extends Resource {
  readonly properties?: ImageTemplateProperties;
}

/** Parameters for updating an image template. */
export interface ImageTemplateUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** The list of image templates. */
export interface ImageTemplateListResult {
  readonly nextLink?: string;
  readonly value?: readonly ImageTemplate[];
}

/** The Sub Resource model definition. */
export interface SubResource {
  readonly id?: string;
  readonly name: string;
  readonly type?: string;
}

/** Properties of a run output. */
export interface RunOutputProperties {
  readonly artifactId?: string;
  readonly provisioningState?: ProvisioningState;
}

/** An output created by running an image template. */
export interface RunOutput extends SubResource {
  readonly properties?: RunOutputProperties;
}

/** The list of run outputs. */
export interface RunOutputCollection {
  readonly nextLink?: string;
  readonly value?: readonly RunOutput[];
}

/** Accepted response of the asynchronous run operation. */
export interface RunTemplateResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link ImageBuilderClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-02-01-preview`. */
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
const DEFAULT_API_VERSION = "2018-02-01-preview";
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
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Virtual Machine Image Builder management API.
 *
 * @example
 * const client = new ImageBuilderClient({ token: process.env.AZURE_TOKEN });
 * const templates = await client.listImageTemplates(subscriptionId);
 */
export class ImageBuilderClient {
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

  /** `GET /providers/Microsoft.VirtualMachineImages/operations` - list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.VirtualMachineImages/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates`. */
  async listImageTemplates(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplateListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates", {
      subscriptionId,
    });
    return this.send<ImageTemplateListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates`. */
  async listImageTemplatesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplateListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ImageTemplateListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../imageTemplates/{imageTemplateName}` - delete an image template. */
  async deleteImageTemplate(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(TEMPLATES_PATH, { subscriptionId, resourceGroupName, imageTemplateName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../imageTemplates/{imageTemplateName}` - get one image template. */
  async getImageTemplate(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    const path = fillPath(TEMPLATES_PATH, { subscriptionId, resourceGroupName, imageTemplateName });
    return this.send<ImageTemplate>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../imageTemplates/{imageTemplateName}` - update template tags. */
  async updateImageTemplate(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    body: ImageTemplateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    const path = fillPath(TEMPLATES_PATH, { subscriptionId, resourceGroupName, imageTemplateName });
    return this.send<ImageTemplate>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../imageTemplates/{imageTemplateName}` - create or update an image template. */
  async createOrUpdateImageTemplate(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    body: ImageTemplate,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    const path = fillPath(TEMPLATES_PATH, { subscriptionId, resourceGroupName, imageTemplateName });
    return this.send<ImageTemplate>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../imageTemplates/{imageTemplateName}/run` - start building artifacts. */
  async runImageTemplate(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    options: RequestOptions = {}
  ): Promise<RunTemplateResult> {
    const path = fillPath(`${TEMPLATES_PATH}/run`, {
      subscriptionId,
      resourceGroupName,
      imageTemplateName,
    });
    const result = await this.sendRaw("POST", path, { signal: options.signal });
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  /** `GET .../imageTemplates/{imageTemplateName}/runOutputs` - list run outputs. */
  async listRunOutputs(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    options: RequestOptions = {}
  ): Promise<RunOutputCollection> {
    const path = fillPath(`${TEMPLATES_PATH}/runOutputs`, {
      subscriptionId,
      resourceGroupName,
      imageTemplateName,
    });
    return this.send<RunOutputCollection>("GET", path, { signal: options.signal });
  }

  /** `GET .../imageTemplates/{imageTemplateName}/runOutputs/{runOutputName}`. */
  async getRunOutput(
    subscriptionId: string,
    resourceGroupName: string,
    imageTemplateName: string,
    runOutputName: string,
    options: RequestOptions = {}
  ): Promise<RunOutput> {
    const path = fillPath(`${TEMPLATES_PATH}/runOutputs/{runOutputName}`, {
      subscriptionId,
      resourceGroupName,
      imageTemplateName,
      runOutputName,
    });
    return this.send<RunOutput>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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

/** Convenience factory mirroring `new ImageBuilderClient(options)`. */
export function createClient(options: ClientOptions = {}): ImageBuilderClient {
  return new ImageBuilderClient(options);
}
