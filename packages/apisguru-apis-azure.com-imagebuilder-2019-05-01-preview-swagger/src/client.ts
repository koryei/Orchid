/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Machine Image Builder API
 * (`apisguru-apis-azure.com-imagebuilder-2019-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TEMPLATE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.VirtualMachineImages/imageTemplates";
const TEMPLATE_ITEM_PATH = `${TEMPLATE_PATH}/{imageTemplateName}`;

/** Canonical path templates of the OpenAPI document. */
export const API_PATHS = {
  operations: "/providers/Microsoft.VirtualMachineImages/operations",
  templatesBySubscription: "/subscriptions/{subscriptionId}/providers/Microsoft.VirtualMachineImages/imageTemplates",
  templatesByResourceGroup: TEMPLATE_PATH,
  template: TEMPLATE_ITEM_PATH,
  run: `${TEMPLATE_ITEM_PATH}/run`,
  runOutputs: `${TEMPLATE_ITEM_PATH}/runOutputs`,
  runOutput: `${TEMPLATE_ITEM_PATH}/runOutputs/{runOutputName}`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API_PATHS.operations, operationId: "Operations_List" },
  { method: "GET", path: API_PATHS.templatesBySubscription, operationId: "VirtualMachineImageTemplates_List" },
  {
    method: "GET",
    path: API_PATHS.templatesByResourceGroup,
    operationId: "VirtualMachineImageTemplates_ListByResourceGroup",
  },
  { method: "DELETE", path: API_PATHS.template, operationId: "VirtualMachineImageTemplates_Delete" },
  { method: "GET", path: API_PATHS.template, operationId: "VirtualMachineImageTemplates_Get" },
  { method: "PATCH", path: API_PATHS.template, operationId: "VirtualMachineImageTemplates_Update" },
  { method: "PUT", path: API_PATHS.template, operationId: "VirtualMachineImageTemplates_CreateOrUpdate" },
  { method: "POST", path: API_PATHS.run, operationId: "VirtualMachineImageTemplates_Run" },
  { method: "GET", path: API_PATHS.runOutputs, operationId: "VirtualMachineImageTemplates_ListRunOutputs" },
  { method: "GET", path: API_PATHS.runOutput, operationId: "VirtualMachineImageTemplates_GetRunOutput" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an image template resource. */
export type ProvisioningState = "Creating" | "Updating" | "Succeeded" | "Failed" | "Deleting";

/** Fields shared by every Azure Resource Manager resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Identity attached to an image template. */
export interface ImageTemplateIdentity {
  readonly type?: "UserAssigned" | "None";
  readonly userAssignedIdentities?: Record<string, { clientId?: string; principalId?: string }>;
}

/** A single image customization step. */
export interface ImageTemplateCustomizer {
  readonly type: string;
  readonly name?: string;
  readonly scriptUri?: string;
  readonly inline?: readonly string[];
  readonly sha256Checksum?: string;
  readonly destination?: string;
  readonly runElevated?: boolean;
  readonly validExitCodes?: readonly number[];
  readonly restartCheckCommand?: string;
  readonly restartCommand?: string;
  readonly restartTimeout?: string;
}

/** A distribution target for a built image. */
export interface ImageTemplateDistributor {
  readonly type: string;
  readonly runOutputName?: string;
  readonly artifactTags?: Record<string, string>;
  readonly imageId?: string;
  readonly location?: string;
  readonly galleryImageId?: string;
  readonly replicationRegions?: readonly string[];
}

/** Source image used as the starting point of a build. */
export interface ImageTemplateSource {
  readonly type: string;
  readonly imageId?: string;
  readonly imageVersionId?: string;
  readonly offer?: string;
  readonly publisher?: string;
  readonly sku?: string;
  readonly version?: string;
  readonly sourceUri?: string;
  readonly sha256Checksum?: string;
}

/** Status of the most recent run of an image template. */
export interface ImageTemplateLastRunStatus {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly runState?: "Running" | "Succeeded" | "PartiallySucceeded" | "Failed";
  readonly runSubState?: "Queued" | "Building" | "Customizing" | "Distributing";
  readonly message?: string;
}

/** Mutable properties of an image template. */
export interface ImageTemplateProperties {
  readonly buildTimeoutInMinutes?: number;
  readonly customize?: readonly ImageTemplateCustomizer[];
  readonly distribute?: readonly ImageTemplateDistributor[];
  readonly source?: ImageTemplateSource;
  readonly vmProfile?: { readonly vmSize?: string };
  readonly lastRunStatus?: ImageTemplateLastRunStatus;
  readonly provisioningState?: ProvisioningState;
  readonly provisioningError?: { readonly message?: string; readonly provisioningErrorCode?: string };
}

/** An ARM resource managed by the Microsoft.VirtualMachineImages provider. */
export interface ImageTemplate extends ArmResource {
  readonly identity?: ImageTemplateIdentity;
  readonly properties?: ImageTemplateProperties;
}

/** Parameters accepted by the PATCH operation. */
export interface ImageTemplateUpdateParameters {
  readonly identity?: ImageTemplateIdentity;
  readonly tags?: Record<string, string>;
}

/** Paged list of image templates. */
export interface ImageTemplateListResult {
  readonly value?: readonly ImageTemplate[];
  readonly nextLink?: string;
}

/** Output artifact produced by a run. */
export interface RunOutput extends ArmResource {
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

/** A REST API operation advertised by the provider. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
  readonly properties?: Record<string, unknown>;
}

/** Paged list of provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Error payload returned by the service. */
export interface ApiErrorPayload {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly { code?: string; message?: string; target?: string }[];
  readonly innerError?: { exceptionType?: string; errorDetail?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** ARM subscription id used when a call does not pass one explicitly. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  token?: string;
  /** `api-version` query value (default `2019-05-01-preview`). */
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
const DEFAULT_API_VERSION = "2019-05-01-preview";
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
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Virtual Machine Image Builder API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", token: process.env.AZURE_TOKEN });
 * const templates = await client.listImageTemplatesBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, params: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(pathTemplate, params);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.VirtualMachineImages/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", API_PATHS.operations, {}, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../imageTemplates` — list templates in a subscription. */
  async listImageTemplatesBySubscription(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplateListResult> {
    return this.request<ImageTemplateListResult>(
      "GET",
      API_PATHS.templatesBySubscription,
      { subscriptionId: this.requireSubscription(subscriptionId) },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/.../imageTemplates`. */
  async listImageTemplatesByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplateListResult> {
    return this.request<ImageTemplateListResult>(
      "GET",
      API_PATHS.templatesByResourceGroup,
      { subscriptionId: this.requireSubscription(subscriptionId), resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../imageTemplates/{imageTemplateName}` — fetch one image template. */
  async getImageTemplate(
    resourceGroupName: string,
    imageTemplateName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    return this.request<ImageTemplate>(
      "GET",
      API_PATHS.template,
      this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../imageTemplates/{imageTemplateName}` — create or update an image template. */
  async createOrUpdateImageTemplate(
    resourceGroupName: string,
    imageTemplateName: string,
    body: ImageTemplate,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    return this.request<ImageTemplate>(
      "PUT",
      API_PATHS.template,
      this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../imageTemplates/{imageTemplateName}` — update tags and identity. */
  async updateImageTemplate(
    resourceGroupName: string,
    imageTemplateName: string,
    body: ImageTemplateUpdateParameters,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ImageTemplate> {
    return this.request<ImageTemplate>(
      "PATCH",
      API_PATHS.template,
      this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../imageTemplates/{imageTemplateName}` — delete an image template. */
  async deleteImageTemplate(
    resourceGroupName: string,
    imageTemplateName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      API_PATHS.template,
      this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `POST .../imageTemplates/{imageTemplateName}/run` — start an image build. */
  async runImageTemplate(
    resourceGroupName: string,
    imageTemplateName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      API_PATHS.run,
      this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../imageTemplates/{imageTemplateName}/runOutputs` — list run outputs. */
  async listRunOutputs(
    resourceGroupName: string,
    imageTemplateName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RunOutputCollection> {
    return this.request<RunOutputCollection>(
      "GET",
      API_PATHS.runOutputs,
      this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../imageTemplates/{imageTemplateName}/runOutputs/{runOutputName}` — fetch one run output. */
  async getRunOutput(
    resourceGroupName: string,
    imageTemplateName: string,
    runOutputName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<RunOutput> {
    return this.request<RunOutput>(
      "GET",
      API_PATHS.runOutput,
      { ...this.resourceParams(resourceGroupName, imageTemplateName, subscriptionId), runOutputName },
      {},
      undefined,
      options
    );
  }

  private requireSubscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required (pass it per call or in ClientOptions)");
    }
    return value;
  }

  private resourceParams(
    resourceGroupName: string,
    imageTemplateName: string,
    subscriptionId?: string
  ): Record<string, string> {
    return {
      subscriptionId: this.requireSubscription(subscriptionId),
      resourceGroupName,
      imageTemplateName,
    };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { "api-version": this.apiVersion, ...query });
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
