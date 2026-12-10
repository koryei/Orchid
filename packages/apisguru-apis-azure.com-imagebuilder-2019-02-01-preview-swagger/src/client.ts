/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Machine Image Builder API
 * (`apisguru-apis-azure.com-imagebuilder-2019-02-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Resource path of a single image template. */
const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates/{imageTemplateName}";

/** Resource path of a single run output. */
const RUN_OUTPUT_PATH = `${TEMPLATE_PATH}/runOutputs/{runOutputName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.VirtualMachineImages/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
    operationId: "VirtualMachineImageTemplates_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates",
    operationId: "VirtualMachineImageTemplates_ListByResourceGroup",
  },
  { method: "DELETE", path: TEMPLATE_PATH, operationId: "VirtualMachineImageTemplates_Delete" },
  { method: "GET", path: TEMPLATE_PATH, operationId: "VirtualMachineImageTemplates_Get" },
  { method: "PATCH", path: TEMPLATE_PATH, operationId: "VirtualMachineImageTemplates_Update" },
  { method: "PUT", path: TEMPLATE_PATH, operationId: "VirtualMachineImageTemplates_CreateOrUpdate" },
  { method: "POST", path: `${TEMPLATE_PATH}/run`, operationId: "VirtualMachineImageTemplates_Run" },
  { method: "GET", path: `${TEMPLATE_PATH}/runOutputs`, operationId: "VirtualMachineImageTemplates_ListRunOutputs" },
  { method: "GET", path: RUN_OUTPUT_PATH, operationId: "VirtualMachineImageTemplates_GetRunOutput" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Resource model shared by image templates and run outputs. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Provisioning state of an image template resource. */
export type ProvisioningState = "Creating" | "Succeeded" | "Failed" | "Deleting";

/** Status of the last run of an image template. */
export interface ImageTemplateLastRunStatus {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly runState?: "Running" | "Succeeded" | "PartiallySucceeded" | "Failed";
  readonly runSubState?: "Queued" | "Building" | "Customizing" | "Distributing";
  readonly message?: string;
}

/** Properties payload of an image template. */
export interface ImageTemplateProperties {
  readonly source?: JsonObject;
  readonly customize?: readonly JsonObject[];
  readonly distribute?: readonly JsonObject[];
  readonly provisioningState?: ProvisioningState;
  readonly lastRunStatus?: ImageTemplateLastRunStatus;
  readonly provisioningError?: JsonObject;
}

/** A virtual machine image template. */
export interface ImageTemplate extends Resource {
  readonly properties?: ImageTemplateProperties;
}

/** Paged list of image templates. */
export interface ImageTemplateListResult {
  readonly value?: readonly ImageTemplate[];
  readonly nextLink?: string;
}

/** Parameters for updating an image template (tags only). */
export interface ImageTemplateUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** A run output produced by running an image template. */
export interface RunOutput extends Resource {
  readonly properties?: {
    readonly artifactId?: string;
    readonly artifactUri?: string;
    readonly provisioningState?: ProvisioningState;
  };
}

/** Paged list of run outputs. */
export interface RunOutputCollection {
  readonly value?: readonly RunOutput[];
  readonly nextLink?: string;
}

/** A REST API operation supported by the resource provider. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
  readonly properties?: JsonObject;
}

/** Paged list of provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value (default `2019-02-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Path parameters shared by the image template operations. */
export interface TemplatePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  imageTemplateName: string;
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
const DEFAULT_API_VERSION = "2019-02-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function templateParams(params: TemplatePathParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    imageTemplateName: params.imageTemplateName,
  };
}

/**
 * Typed client for the Azure Virtual Machine Image Builder API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const templates = await client.listImageTemplates(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET /providers/Microsoft.VirtualMachineImages/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.VirtualMachineImages/operations", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates` */
  async listImageTemplates(subscriptionId: string, options: RequestOptions = {}): Promise<ImageTemplateListResult> {
    const path = `/subscriptions/${encodeURIComponent(subscriptionId)}/providers/Microsoft.VirtualMachineImages/imageTemplates`;
    return this.request<ImageTemplateListResult>("GET", path, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates` */
  async listImageTemplatesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplateListResult> {
    const path = `/subscriptions/${encodeURIComponent(subscriptionId)}/resourceGroups/${encodeURIComponent(
      resourceGroupName
    )}/providers/Microsoft.VirtualMachineImages/imageTemplates`;
    return this.request<ImageTemplateListResult>("GET", path, {}, options);
  }

  /** `DELETE .../imageTemplates/{imageTemplateName}` */
  async deleteImageTemplate(params: TemplatePathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", fillPath(TEMPLATE_PATH, templateParams(params)), {}, options);
  }

  /** `GET .../imageTemplates/{imageTemplateName}` */
  async getImageTemplate(params: TemplatePathParams, options: RequestOptions = {}): Promise<ImageTemplate> {
    return this.request<ImageTemplate>("GET", fillPath(TEMPLATE_PATH, templateParams(params)), {}, options);
  }

  /** `PATCH .../imageTemplates/{imageTemplateName}` */
  async updateImageTemplate(
    params: TemplatePathParams,
    body: ImageTemplateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    return this.request<ImageTemplate>("PATCH", fillPath(TEMPLATE_PATH, templateParams(params)), {}, options, body);
  }

  /** `PUT .../imageTemplates/{imageTemplateName}` */
  async createOrUpdateImageTemplate(
    params: TemplatePathParams,
    body: ImageTemplate,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    return this.request<ImageTemplate>("PUT", fillPath(TEMPLATE_PATH, templateParams(params)), {}, options, body);
  }

  /** `POST .../imageTemplates/{imageTemplateName}/run` */
  async runImageTemplate(params: TemplatePathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("POST", `${fillPath(TEMPLATE_PATH, templateParams(params))}/run`, {}, options);
  }

  /** `GET .../imageTemplates/{imageTemplateName}/runOutputs` */
  async listRunOutputs(params: TemplatePathParams, options: RequestOptions = {}): Promise<RunOutputCollection> {
    return this.request<RunOutputCollection>(
      "GET",
      `${fillPath(TEMPLATE_PATH, templateParams(params))}/runOutputs`,
      {},
      options
    );
  }

  /** `GET .../imageTemplates/{imageTemplateName}/runOutputs/{runOutputName}` */
  async getRunOutput(
    params: TemplatePathParams & { runOutputName: string },
    options: RequestOptions = {}
  ): Promise<RunOutput> {
    const path = fillPath(RUN_OUTPUT_PATH, { ...templateParams(params), runOutputName: params.runOutputName });
    return this.request<RunOutput>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
