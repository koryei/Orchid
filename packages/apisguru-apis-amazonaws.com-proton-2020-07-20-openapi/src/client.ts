/**
 * Zero-dependency TypeScript SDK for AWS Proton
 * (`apisguru-apis-amazonaws.com-proton-2020-07-20-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * The Proton API is an AWS JSON-RPC service: every operation is a `POST` to `/`
 * with the operation name carried in the `X-Amz-Target` header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Prefix shared by every Proton operation path. */
const TARGET_PREFIX = "/#X-Amz-Target=AwsProton20200720.";
const TARGET_HEADER_PREFIX = "X-Amz-Target=";

/** Every `operationId` defined by the Proton OpenAPI document. */
const OPERATIONS: readonly string[] = [
  "AcceptEnvironmentAccountConnection",
  "CancelComponentDeployment",
  "CancelEnvironmentDeployment",
  "CancelServiceInstanceDeployment",
  "CancelServicePipelineDeployment",
  "CreateComponent",
  "CreateEnvironment",
  "CreateEnvironmentAccountConnection",
  "CreateEnvironmentTemplate",
  "CreateEnvironmentTemplateVersion",
  "CreateRepository",
  "CreateService",
  "CreateServiceInstance",
  "CreateServiceSyncConfig",
  "CreateServiceTemplate",
  "CreateServiceTemplateVersion",
  "CreateTemplateSyncConfig",
  "DeleteComponent",
  "DeleteDeployment",
  "DeleteEnvironment",
  "DeleteEnvironmentAccountConnection",
  "DeleteEnvironmentTemplate",
  "DeleteEnvironmentTemplateVersion",
  "DeleteRepository",
  "DeleteService",
  "DeleteServiceSyncConfig",
  "DeleteServiceTemplate",
  "DeleteServiceTemplateVersion",
  "DeleteTemplateSyncConfig",
  "GetAccountSettings",
  "GetComponent",
  "GetDeployment",
  "GetEnvironment",
  "GetEnvironmentAccountConnection",
  "GetEnvironmentTemplate",
  "GetEnvironmentTemplateVersion",
  "GetRepository",
  "GetRepositorySyncStatus",
  "GetResourcesSummary",
  "GetService",
  "GetServiceInstance",
  "GetServiceInstanceSyncStatus",
  "GetServiceSyncBlockerSummary",
  "GetServiceSyncConfig",
  "GetServiceTemplate",
  "GetServiceTemplateVersion",
  "GetTemplateSyncConfig",
  "GetTemplateSyncStatus",
  "ListComponentOutputs",
  "ListComponentProvisionedResources",
  "ListComponents",
  "ListDeployments",
  "ListEnvironmentAccountConnections",
  "ListEnvironmentOutputs",
  "ListEnvironmentProvisionedResources",
  "ListEnvironmentTemplateVersions",
  "ListEnvironmentTemplates",
  "ListEnvironments",
  "ListRepositories",
  "ListRepositorySyncDefinitions",
  "ListServiceInstanceOutputs",
  "ListServiceInstanceProvisionedResources",
  "ListServiceInstances",
  "ListServicePipelineOutputs",
  "ListServicePipelineProvisionedResources",
  "ListServiceTemplateVersions",
  "ListServiceTemplates",
  "ListServices",
  "ListTagsForResource",
  "NotifyResourceDeploymentStatusChange",
  "RejectEnvironmentAccountConnection",
  "TagResource",
  "UntagResource",
  "UpdateAccountSettings",
  "UpdateComponent",
  "UpdateEnvironment",
  "UpdateEnvironmentAccountConnection",
  "UpdateEnvironmentTemplate",
  "UpdateEnvironmentTemplateVersion",
  "UpdateService",
  "UpdateServiceInstance",
  "UpdateServicePipeline",
  "UpdateServiceSyncBlocker",
  "UpdateServiceSyncConfig",
  "UpdateServiceTemplate",
  "UpdateServiceTemplateVersion",
  "UpdateTemplateSyncConfig",
];

/** 100% of the `(METHOD, path)` pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_PREFIX}${operationId}`,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON scalar, array or object. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Decoded JSON response body. */
export interface ProtonResponse {
  readonly [key: string]: unknown;
}

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Query-string map. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Extra headers supplied per call. */
export type HeadersInput = Readonly<Record<string, string>>;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Query-string parameters (`nextToken`, `maxResults`). */
  readonly query?: Query;
  /** JSON request body (the Proton action input). */
  readonly body?: JsonValue;
  /** Per-call headers (merged over client headers). */
  readonly headers?: HeadersInput;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link ProtonClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://proton.<region>.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: HeadersInput;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE = new Set<number>([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function isList(value: QueryValue): value is readonly (string | number)[] {
  return typeof value === "object" && value !== null;
}

/**
 * Split an OpenAPI path into its request target and its `X-Amz-Target`
 * marker. Proton paths look like `/#X-Amz-Target=AwsProton20200720.GetService`,
 * where the fragment names the header that selects the action.
 */
export function splitTargetPath(path: string): { pathname: string; target: string | null } {
  const hash = path.indexOf("#");
  if (hash < 0) {
    return { pathname: path, target: null };
  }
  const fragment = path.slice(hash + 1);
  return {
    pathname: path.slice(0, hash),
    target: fragment.startsWith(TARGET_HEADER_PREFIX)
      ? fragment.slice(TARGET_HEADER_PREFIX.length)
      : null,
  };
}

/**
 * Typed client for AWS Proton.
 *
 * @example
 * const client = new ProtonClient({ region: "eu-west-1" });
 * const env = await client.getEnvironment({ body: { name: "prod" } });
 */
export class ProtonClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: HeadersInput;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://proton.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an OpenAPI path plus query parameters. */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const { pathname } = splitTargetPath(path);
    const url = new URL(
      `${base}${pathname.startsWith("/") ? pathname : `/${pathname}`}`
    );
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      if (isList(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation by method/path, used by generated and MCP callers. */
  async invoke<T>(
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const { target } = splitTargetPath(path);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const upper = method.toUpperCase();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, safeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (target !== null) {
          headers.set("X-Amz-Target", safeHeader(target));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }

  /** Dispatch one Proton action by `operationId`. */
  private op(operationId: string, options: CallOptions = {}): Promise<ProtonResponse> {
    return this.invoke<ProtonResponse>("POST", `${TARGET_PREFIX}${operationId}`, options);
  }

  /** `AcceptEnvironmentAccountConnection` - accept an environment account connection request. */
  acceptEnvironmentAccountConnection(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("AcceptEnvironmentAccountConnection", options);
  }

  /** `CancelComponentDeployment` - cancel an in-progress component deployment. */
  cancelComponentDeployment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CancelComponentDeployment", options);
  }

  /** `CancelEnvironmentDeployment` - cancel an in-progress environment deployment. */
  cancelEnvironmentDeployment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CancelEnvironmentDeployment", options);
  }

  /** `CancelServiceInstanceDeployment` - cancel an in-progress service instance deployment. */
  cancelServiceInstanceDeployment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CancelServiceInstanceDeployment", options);
  }

  /** `CancelServicePipelineDeployment` - cancel an in-progress service pipeline deployment. */
  cancelServicePipelineDeployment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CancelServicePipelineDeployment", options);
  }

  /** `CreateComponent` - create a component attached to an environment or instance. */
  createComponent(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateComponent", options);
  }

  /** `CreateEnvironment` - deploy a new environment from an environment template. */
  createEnvironment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateEnvironment", options);
  }

  /** `CreateEnvironmentAccountConnection` - create an environment account connection. */
  createEnvironmentAccountConnection(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateEnvironmentAccountConnection", options);
  }

  /** `CreateEnvironmentTemplate` - register a new environment template. */
  createEnvironmentTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateEnvironmentTemplate", options);
  }

  /** `CreateEnvironmentTemplateVersion` - publish a new template version. */
  createEnvironmentTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateEnvironmentTemplateVersion", options);
  }

  /** `CreateRepository` - link a source repository to Proton. */
  createRepository(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateRepository", options);
  }

  /** `CreateService` - create a service from a service template. */
  createService(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateService", options);
  }

  /** `CreateServiceInstance` - create a service instance. */
  createServiceInstance(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateServiceInstance", options);
  }

  /** `CreateServiceSyncConfig` - create the Proton Ops file configuration. */
  createServiceSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateServiceSyncConfig", options);
  }

  /** `CreateServiceTemplate` - register a new service template. */
  createServiceTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateServiceTemplate", options);
  }

  /** `CreateServiceTemplateVersion` - publish a new service template version. */
  createServiceTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateServiceTemplateVersion", options);
  }

  /** `CreateTemplateSyncConfig` - enable template sync from a linked repository. */
  createTemplateSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("CreateTemplateSyncConfig", options);
  }

  /** `DeleteComponent` - delete a component. */
  deleteComponent(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteComponent", options);
  }

  /** `DeleteDeployment` - delete a deployment. */
  deleteDeployment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteDeployment", options);
  }

  /** `DeleteEnvironment` - delete an environment. */
  deleteEnvironment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteEnvironment", options);
  }

  /** `DeleteEnvironmentAccountConnection` - delete an environment account connection. */
  deleteEnvironmentAccountConnection(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteEnvironmentAccountConnection", options);
  }

  /** `DeleteEnvironmentTemplate` - delete an environment template. */
  deleteEnvironmentTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteEnvironmentTemplate", options);
  }

  /** `DeleteEnvironmentTemplateVersion` - delete a template version. */
  deleteEnvironmentTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteEnvironmentTemplateVersion", options);
  }

  /** `DeleteRepository` - unlink a repository from Proton. */
  deleteRepository(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteRepository", options);
  }

  /** `DeleteService` - delete a service with its instances and pipeline. */
  deleteService(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteService", options);
  }

  /** `DeleteServiceSyncConfig` - delete the Proton Ops file configuration. */
  deleteServiceSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteServiceSyncConfig", options);
  }

  /** `DeleteServiceTemplate` - delete a service template. */
  deleteServiceTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteServiceTemplate", options);
  }

  /** `DeleteServiceTemplateVersion` - delete a service template version. */
  deleteServiceTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteServiceTemplateVersion", options);
  }

  /** `DeleteTemplateSyncConfig` - delete a template sync configuration. */
  deleteTemplateSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("DeleteTemplateSyncConfig", options);
  }

  /** `GetAccountSettings` - read account-wide Proton settings. */
  getAccountSettings(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetAccountSettings", options);
  }

  /** `GetComponent` - read a component. */
  getComponent(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetComponent", options);
  }

  /** `GetDeployment` - read a deployment. */
  getDeployment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetDeployment", options);
  }

  /** `GetEnvironment` - read an environment. */
  getEnvironment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetEnvironment", options);
  }

  /** `GetEnvironmentAccountConnection` - read an environment account connection. */
  getEnvironmentAccountConnection(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetEnvironmentAccountConnection", options);
  }

  /** `GetEnvironmentTemplate` - read an environment template. */
  getEnvironmentTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetEnvironmentTemplate", options);
  }

  /** `GetEnvironmentTemplateVersion` - read an environment template version. */
  getEnvironmentTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetEnvironmentTemplateVersion", options);
  }

  /** `GetRepository` - read a linked repository. */
  getRepository(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetRepository", options);
  }

  /** `GetRepositorySyncStatus` - read the sync status of a repository. */
  getRepositorySyncStatus(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetRepositorySyncStatus", options);
  }

  /** `GetResourcesSummary` - read counts of Proton resources. */
  getResourcesSummary(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetResourcesSummary", options);
  }

  /** `GetService` - read a service. */
  getService(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetService", options);
  }

  /** `GetServiceInstance` - read a service instance. */
  getServiceInstance(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetServiceInstance", options);
  }

  /** `GetServiceInstanceSyncStatus` - read the sync status of a service instance. */
  getServiceInstanceSyncStatus(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetServiceInstanceSyncStatus", options);
  }

  /** `GetServiceSyncBlockerSummary` - read the service sync blocker summary. */
  getServiceSyncBlockerSummary(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetServiceSyncBlockerSummary", options);
  }

  /** `GetServiceSyncConfig` - read the service sync configuration. */
  getServiceSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetServiceSyncConfig", options);
  }

  /** `GetServiceTemplate` - read a service template. */
  getServiceTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetServiceTemplate", options);
  }

  /** `GetServiceTemplateVersion` - read a service template version. */
  getServiceTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetServiceTemplateVersion", options);
  }

  /** `GetTemplateSyncConfig` - read a template sync configuration. */
  getTemplateSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetTemplateSyncConfig", options);
  }

  /** `GetTemplateSyncStatus` - read the status of a template sync. */
  getTemplateSyncStatus(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("GetTemplateSyncStatus", options);
  }

  /** `ListComponentOutputs` - list component IaC outputs. */
  listComponentOutputs(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListComponentOutputs", options);
  }

  /** `ListComponentProvisionedResources` - list component provisioned resources. */
  listComponentProvisionedResources(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListComponentProvisionedResources", options);
  }

  /** `ListComponents` - list components with summary data. */
  listComponents(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListComponents", options);
  }

  /** `ListDeployments` - list deployments. */
  listDeployments(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListDeployments", options);
  }

  /** `ListEnvironmentAccountConnections` - list environment account connections. */
  listEnvironmentAccountConnections(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListEnvironmentAccountConnections", options);
  }

  /** `ListEnvironmentOutputs` - list environment IaC outputs. */
  listEnvironmentOutputs(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListEnvironmentOutputs", options);
  }

  /** `ListEnvironmentProvisionedResources` - list environment provisioned resources. */
  listEnvironmentProvisionedResources(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListEnvironmentProvisionedResources", options);
  }

  /** `ListEnvironmentTemplateVersions` - list environment template versions. */
  listEnvironmentTemplateVersions(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListEnvironmentTemplateVersions", options);
  }

  /** `ListEnvironmentTemplates` - list environment templates. */
  listEnvironmentTemplates(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListEnvironmentTemplates", options);
  }

  /** `ListEnvironments` - list environments. */
  listEnvironments(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListEnvironments", options);
  }

  /** `ListRepositories` - list linked repositories. */
  listRepositories(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListRepositories", options);
  }

  /** `ListRepositorySyncDefinitions` - list repository sync definitions. */
  listRepositorySyncDefinitions(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListRepositorySyncDefinitions", options);
  }

  /** `ListServiceInstanceOutputs` - list service instance IaC outputs. */
  listServiceInstanceOutputs(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServiceInstanceOutputs", options);
  }

  /** `ListServiceInstanceProvisionedResources` - list service instance provisioned resources. */
  listServiceInstanceProvisionedResources(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServiceInstanceProvisionedResources", options);
  }

  /** `ListServiceInstances` - list service instances. */
  listServiceInstances(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServiceInstances", options);
  }

  /** `ListServicePipelineOutputs` - list service pipeline IaC outputs. */
  listServicePipelineOutputs(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServicePipelineOutputs", options);
  }

  /** `ListServicePipelineProvisionedResources` - list pipeline provisioned resources. */
  listServicePipelineProvisionedResources(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServicePipelineProvisionedResources", options);
  }

  /** `ListServiceTemplateVersions` - list service template versions. */
  listServiceTemplateVersions(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServiceTemplateVersions", options);
  }

  /** `ListServiceTemplates` - list service templates. */
  listServiceTemplates(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServiceTemplates", options);
  }

  /** `ListServices` - list services. */
  listServices(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListServices", options);
  }

  /** `ListTagsForResource` - list the tags of a resource. */
  listTagsForResource(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("ListTagsForResource", options);
  }

  /** `NotifyResourceDeploymentStatusChange` - report a provisioned resource status change. */
  notifyResourceDeploymentStatusChange(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("NotifyResourceDeploymentStatusChange", options);
  }

  /** `RejectEnvironmentAccountConnection` - reject an environment account connection. */
  rejectEnvironmentAccountConnection(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("RejectEnvironmentAccountConnection", options);
  }

  /** `TagResource` - tag a Proton resource. */
  tagResource(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("TagResource", options);
  }

  /** `UntagResource` - remove tags from a Proton resource. */
  untagResource(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UntagResource", options);
  }

  /** `UpdateAccountSettings` - update account-wide Proton settings. */
  updateAccountSettings(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateAccountSettings", options);
  }

  /** `UpdateComponent` - update a component. */
  updateComponent(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateComponent", options);
  }

  /** `UpdateEnvironment` - update an environment. */
  updateEnvironment(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateEnvironment", options);
  }

  /** `UpdateEnvironmentAccountConnection` - update an environment account connection. */
  updateEnvironmentAccountConnection(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateEnvironmentAccountConnection", options);
  }

  /** `UpdateEnvironmentTemplate` - update an environment template. */
  updateEnvironmentTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateEnvironmentTemplate", options);
  }

  /** `UpdateEnvironmentTemplateVersion` - update a template version. */
  updateEnvironmentTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateEnvironmentTemplateVersion", options);
  }

  /** `UpdateService` - edit a service description or spec. */
  updateService(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateService", options);
  }

  /** `UpdateServiceInstance` - update a service instance. */
  updateServiceInstance(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateServiceInstance", options);
  }

  /** `UpdateServicePipeline` - update the service pipeline. */
  updateServicePipeline(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateServicePipeline", options);
  }

  /** `UpdateServiceSyncBlocker` - resolve a service sync blocker. */
  updateServiceSyncBlocker(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateServiceSyncBlocker", options);
  }

  /** `UpdateServiceSyncConfig` - update the Proton Ops file configuration. */
  updateServiceSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateServiceSyncConfig", options);
  }

  /** `UpdateServiceTemplate` - update a service template. */
  updateServiceTemplate(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateServiceTemplate", options);
  }

  /** `UpdateServiceTemplateVersion` - update a service template version. */
  updateServiceTemplateVersion(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateServiceTemplateVersion", options);
  }

  /** `UpdateTemplateSyncConfig` - update a template sync configuration. */
  updateTemplateSyncConfig(options: CallOptions = {}): Promise<ProtonResponse> {
    return this.op("UpdateTemplateSyncConfig", options);
  }
}

/** Convenience factory mirroring `new ProtonClient(options)`. */
export function createClient(options: ClientOptions = {}): ProtonClient {
  return new ProtonClient(options);
}
