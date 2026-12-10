/**
 * Zero-dependency TypeScript SDK for the Azure DevOps Resource Provider
 * (`apisguru-apis-azure.com-devops-2019-07-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.DevOps/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.DevOps/pipelineTemplateDefinitions",
    operationId: "PipelineTemplateDefinitions_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DevOps/pipelines",
    operationId: "Pipelines_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines",
    operationId: "Pipelines_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
    operationId: "Pipelines_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
    operationId: "Pipelines_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
    operationId: "Pipelines_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines/{pipelineName}",
    operationId: "Pipelines_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Display information of an operation. */
export interface OperationDisplayValue {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Properties of an Operation. */
export interface Operation {
  readonly display?: OperationDisplayValue;
  readonly isDataAction?: string;
  readonly name?: string;
}

/** Result of a request to list all operations supported by Microsoft.DevOps. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Representation of a pipeline template input parameter value. */
export interface InputValue {
  readonly displayValue?: string;
  readonly value?: string;
}

/** Data type of a pipeline template input parameter. */
export type InputDataType = "String" | "SecureString" | "Int" | "Bool" | "Authorization";

/** Representation of a pipeline template input parameter. */
export interface InputDescriptor {
  readonly description?: string;
  readonly id: string;
  readonly possibleValues?: readonly InputValue[];
  readonly type?: InputDataType;
}

/** Definition of a pipeline template. */
export interface PipelineTemplateDefinition {
  readonly description?: string;
  readonly id: string;
  readonly inputs?: readonly InputDescriptor[];
}

/** Result of a request to list all pipeline template definitions. */
export interface PipelineTemplateDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PipelineTemplateDefinition[];
}

/** Authorization info used to access a resource (like code repository). */
export interface Authorization {
  readonly authorizationType: "personalAccessToken";
  readonly parameters?: Readonly<Record<string, string>>;
}

/** Type of code repository. */
export type CodeRepositoryType = "gitHub" | "vstsGit";

/** Repository containing the source code for a pipeline. */
export interface CodeRepository {
  readonly authorization?: Authorization;
  readonly defaultBranch: string;
  readonly id: string;
  readonly properties?: Readonly<Record<string, string>>;
  readonly repositoryType: CodeRepositoryType;
}

/** Template used to bootstrap the pipeline. */
export interface PipelineTemplate {
  readonly id: string;
  readonly parameters?: Readonly<Record<string, string>>;
}

/** Configuration used to bootstrap a Pipeline. */
export interface BootstrapConfiguration {
  readonly repository?: CodeRepository;
  readonly template: PipelineTemplate;
}

/** Reference to an Azure DevOps Organization. */
export interface OrganizationReference {
  readonly id?: string;
  readonly name: string;
}

/** Reference to an Azure DevOps Project. */
export interface ProjectReference {
  readonly id?: string;
  readonly name: string;
}

/** Custom properties of a Pipeline. */
export interface PipelineProperties {
  readonly bootstrapConfiguration: BootstrapConfiguration;
  readonly organization: OrganizationReference;
  readonly pipelineId?: number;
  readonly project: ProjectReference;
}

/** An Azure Resource Manager (ARM) resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Azure DevOps Pipeline used to configure CI and CD for Azure resources. */
export interface Pipeline extends Resource {
  readonly properties: PipelineProperties;
}

/** Result of a request to list all Azure Pipelines under a given scope. */
export interface PipelineListResult {
  readonly nextLink?: string;
  readonly value?: readonly Pipeline[];
}

/** Request payload used to update an existing Azure Pipeline. */
export interface PipelineUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Body of an error response from the Pipelines Resource Provider. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response from the Pipelines Resource Provider. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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

/** Options accepted by the two provider-level list operations. */
export interface ProviderListParams {
  apiVersion?: string;
}

/** Options accepted by the subscription-scoped pipeline listing. */
export interface PipelinesBySubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group-scoped pipeline listing. */
export interface PipelinesByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-pipeline operations. */
export interface PipelineParams {
  subscriptionId: string;
  resourceGroupName: string;
  pipelineName: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-07-01-preview";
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

/**
 * Typed client for the Azure DevOps Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const operations = await client.operationsList();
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

  /** `GET /providers/Microsoft.DevOps/operations` — list supported operations. */
  async operationsList(
    params: ProviderListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.DevOps/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.DevOps/pipelineTemplateDefinitions` — list pipeline templates. */
  async pipelineTemplateDefinitionsList(
    params: ProviderListParams = {},
    options: RequestOptions = {}
  ): Promise<PipelineTemplateDefinitionListResult> {
    return this.request<PipelineTemplateDefinitionListResult>(
      "GET",
      "/providers/Microsoft.DevOps/pipelineTemplateDefinitions",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DevOps/pipelines` — list by subscription. */
  async pipelinesListBySubscription(
    params: PipelinesBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PipelineListResult> {
    return this.request<PipelineListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.DevOps/pipelines`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DevOps/pipelines` — list by resource group. */
  async pipelinesListByResourceGroup(
    params: PipelinesByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PipelineListResult> {
    return this.request<PipelineListResult>(
      "GET",
      `${this.groupPath(params)}/pipelines`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../pipelines/{pipelineName}` — get an existing Azure Pipeline. */
  async pipelinesGet(
    params: PipelineParams,
    options: RequestOptions = {}
  ): Promise<Pipeline> {
    return this.request<Pipeline>(
      "GET",
      this.pipelinePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../pipelines/{pipelineName}` — create or update an Azure Pipeline. */
  async pipelinesCreateOrUpdate(
    params: PipelineParams,
    body: Pipeline,
    options: RequestOptions = {}
  ): Promise<Pipeline> {
    return this.request<Pipeline>(
      "PUT",
      this.pipelinePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../pipelines/{pipelineName}` — update the properties (tags) of a pipeline. */
  async pipelinesUpdate(
    params: PipelineParams,
    body: PipelineUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Pipeline> {
    return this.request<Pipeline>(
      "PATCH",
      this.pipelinePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../pipelines/{pipelineName}` — delete an Azure Pipeline. */
  async pipelinesDelete(
    params: PipelineParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.pipelinePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(params: PipelinesByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.DevOps"
    );
  }

  private pipelinePath(params: PipelineParams): string {
    return `${this.groupPath(params)}/pipelines/${encodeSegment(params.pipelineName, "pipelineName")}`;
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
