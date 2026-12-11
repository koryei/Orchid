/*
 * Zero-dependency SDK for AWS Proton, a JSON-RPC service where every
 * operation is a POST to "/" selected by the X-Amz-Target header.
 * Pure Web Standards only: fetch, URL, Headers and AbortController.
 */
import {
  MAX_STRING,
  assertPathShape,
  assertSafeKey,
  assertSafeMethod,
  assertSafePath,
  assertSafeTarget,
  redact,
  safeHeaderName,
  safeHeaderValue,
  sanitizeJson,
} from "./hardening";

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PREFIX = "/#X-Amz-Target=AwsProton20200720.";
const TARGET_HEADER = "X-Amz-Target=";
const NAMES =
  "AcceptEnvironmentAccountConnection CancelComponentDeployment CancelEnvironmentDeployment CancelServiceInstanceDeployment CancelServicePipelineDeployment CreateComponent CreateEnvironment CreateEnvironmentAccountConnection CreateEnvironmentTemplate CreateEnvironmentTemplateVersion CreateRepository CreateService CreateServiceInstance CreateServiceSyncConfig CreateServiceTemplate CreateServiceTemplateVersion CreateTemplateSyncConfig DeleteComponent DeleteDeployment DeleteEnvironment DeleteEnvironmentAccountConnection DeleteEnvironmentTemplate DeleteEnvironmentTemplateVersion DeleteRepository DeleteService DeleteServiceSyncConfig DeleteServiceTemplate DeleteServiceTemplateVersion DeleteTemplateSyncConfig GetAccountSettings GetComponent GetDeployment GetEnvironment GetEnvironmentAccountConnection GetEnvironmentTemplate GetEnvironmentTemplateVersion GetRepository GetRepositorySyncStatus GetResourcesSummary GetService GetServiceInstance GetServiceInstanceSyncStatus GetServiceSyncBlockerSummary GetServiceSyncConfig GetServiceTemplate GetServiceTemplateVersion GetTemplateSyncConfig GetTemplateSyncStatus ListComponentOutputs ListComponentProvisionedResources ListComponents ListDeployments ListEnvironmentAccountConnections ListEnvironmentOutputs ListEnvironmentProvisionedResources ListEnvironmentTemplateVersions ListEnvironmentTemplates ListEnvironments ListRepositories ListRepositorySyncDefinitions ListServiceInstanceOutputs ListServiceInstanceProvisionedResources ListServiceInstances ListServicePipelineOutputs ListServicePipelineProvisionedResources ListServiceTemplateVersions ListServiceTemplates ListServices ListTagsForResource NotifyResourceDeploymentStatusChange RejectEnvironmentAccountConnection TagResource UntagResource UpdateAccountSettings UpdateComponent UpdateEnvironment UpdateEnvironmentAccountConnection UpdateEnvironmentTemplate UpdateEnvironmentTemplateVersion UpdateService UpdateServiceInstance UpdateServicePipeline UpdateServiceSyncBlocker UpdateServiceSyncConfig UpdateServiceTemplate UpdateServiceTemplateVersion UpdateTemplateSyncConfig"
    .split(" ");

/** Whitelisted Proton action names; anything else is refused. */
const NAME_SET: ReadonlySet<string> = new Set(NAMES);

export const SDK_ENDPOINTS: readonly EndpointSpec[] = NAMES.map((operationId) => ({
  method: "POST",
  path: PREFIX + operationId,
  operationId,
}));

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };
export interface JsonObject {
  readonly [key: string]: JsonValue;
}
export interface ProtonResponse {
  readonly [key: string]: unknown;
}
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];
export type Query = Readonly<Record<string, QueryValue>>;
export type HeadersInput = Readonly<Record<string, string>>;

export interface CallOptions {
  readonly query?: Query;
  readonly body?: JsonValue;
  readonly headers?: HeadersInput;
  readonly signal?: AbortSignal;
}

export interface ClientOptions {
  readonly baseUrl?: string;
  readonly region?: string;
  readonly headers?: HeadersInput;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redact(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const REGION = "us-east-1";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Split a Proton path into its request target and its X-Amz-Target marker. */
export function splitTargetPath(path: string): { pathname: string; target: string | null } {
  const hash = path.indexOf("#");
  if (hash < 0) return { pathname: path, target: null };
  const fragment = path.slice(hash + 1);
  return {
    pathname: path.slice(0, hash),
    target: fragment.startsWith(TARGET_HEADER) ? fragment.slice(TARGET_HEADER.length) : null,
  };
}

export class ProtonClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: HeadersInput;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? REGION;
    this.baseUrl = options.baseUrl ?? `https://proton.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an OpenAPI path plus query parameters. */
  buildUrl(path: string, query?: Query): URL {
    assertSafePath(path);
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const { pathname } = splitTargetPath(path);
    assertPathShape(pathname);
    const url = new URL(`${base}${pathname.startsWith("/") ? pathname : `/${pathname}`}`);
    if (url.origin !== origin.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value === undefined || value === null) continue;
      const items: readonly (string | number)[] = Array.isArray(value) ? value : [value];
      for (const item of items) {
        const text = String(item);
        if (text.length > MAX_STRING) throw new Error("Query value too long");
        url.searchParams.append(key, text);
      }
    }
    return url;
  }

  /** Execute any operation by method/path, used by generated and MCP callers. */
  async invoke<T>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const upper = assertSafeMethod(method);
    const url = this.buildUrl(path, options.query);
    const { target } = splitTargetPath(path);
    if (target !== null) assertSafeTarget(target);
    const payload =
      options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));

    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
      headers.set(safeHeaderName(key), safeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (target !== null) headers.set("X-Amz-Target", target);
    if (payload !== undefined) headers.set("Content-Type", "application/json");

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) return parsed as T;
        const retryable = [429, 500, 502, 503, 504].includes(response.status);
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          throw new Error(redact(error instanceof Error ? error.message : "Request failed"));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  /** Dispatch one Proton action by operationId. */
  call(operationId: string, options: CallOptions = {}): Promise<ProtonResponse> {
    if (!NAME_SET.has(operationId)) throw new Error(`Unknown Proton action: ${redact(operationId)}`);
    return this.invoke<ProtonResponse>("POST", PREFIX + operationId, options);
  }
}

/** Signature shared by every generated action method. */
export type Action = (options?: CallOptions) => Promise<ProtonResponse>;

/**
 * Every Proton action exposed as a typed method, declared here and installed
 * on `ProtonClient.prototype` at module load (one loop, no per-action code).
 */
export interface ProtonClient {
  acceptEnvironmentAccountConnection: Action;
  cancelComponentDeployment: Action;
  cancelEnvironmentDeployment: Action;
  cancelServiceInstanceDeployment: Action;
  cancelServicePipelineDeployment: Action;
  createComponent: Action;
  createEnvironment: Action;
  createEnvironmentAccountConnection: Action;
  createEnvironmentTemplate: Action;
  createEnvironmentTemplateVersion: Action;
  createRepository: Action;
  createService: Action;
  createServiceInstance: Action;
  createServiceSyncConfig: Action;
  createServiceTemplate: Action;
  createServiceTemplateVersion: Action;
  createTemplateSyncConfig: Action;
  deleteComponent: Action;
  deleteDeployment: Action;
  deleteEnvironment: Action;
  deleteEnvironmentAccountConnection: Action;
  deleteEnvironmentTemplate: Action;
  deleteEnvironmentTemplateVersion: Action;
  deleteRepository: Action;
  deleteService: Action;
  deleteServiceSyncConfig: Action;
  deleteServiceTemplate: Action;
  deleteServiceTemplateVersion: Action;
  deleteTemplateSyncConfig: Action;
  getAccountSettings: Action;
  getComponent: Action;
  getDeployment: Action;
  getEnvironment: Action;
  getEnvironmentAccountConnection: Action;
  getEnvironmentTemplate: Action;
  getEnvironmentTemplateVersion: Action;
  getRepository: Action;
  getRepositorySyncStatus: Action;
  getResourcesSummary: Action;
  getService: Action;
  getServiceInstance: Action;
  getServiceInstanceSyncStatus: Action;
  getServiceSyncBlockerSummary: Action;
  getServiceSyncConfig: Action;
  getServiceTemplate: Action;
  getServiceTemplateVersion: Action;
  getTemplateSyncConfig: Action;
  getTemplateSyncStatus: Action;
  listComponentOutputs: Action;
  listComponentProvisionedResources: Action;
  listComponents: Action;
  listDeployments: Action;
  listEnvironmentAccountConnections: Action;
  listEnvironmentOutputs: Action;
  listEnvironmentProvisionedResources: Action;
  listEnvironmentTemplateVersions: Action;
  listEnvironmentTemplates: Action;
  listEnvironments: Action;
  listRepositories: Action;
  listRepositorySyncDefinitions: Action;
  listServiceInstanceOutputs: Action;
  listServiceInstanceProvisionedResources: Action;
  listServiceInstances: Action;
  listServicePipelineOutputs: Action;
  listServicePipelineProvisionedResources: Action;
  listServiceTemplateVersions: Action;
  listServiceTemplates: Action;
  listServices: Action;
  listTagsForResource: Action;
  notifyResourceDeploymentStatusChange: Action;
  rejectEnvironmentAccountConnection: Action;
  tagResource: Action;
  untagResource: Action;
  updateAccountSettings: Action;
  updateComponent: Action;
  updateEnvironment: Action;
  updateEnvironmentAccountConnection: Action;
  updateEnvironmentTemplate: Action;
  updateEnvironmentTemplateVersion: Action;
  updateService: Action;
  updateServiceInstance: Action;
  updateServicePipeline: Action;
  updateServiceSyncBlocker: Action;
  updateServiceSyncConfig: Action;
  updateServiceTemplate: Action;
  updateServiceTemplateVersion: Action;
  updateTemplateSyncConfig: Action;
}

const proto = ProtonClient.prototype as unknown as Record<string, Action>;
for (const operationId of NAMES) {
  proto[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: ProtonClient,
    options: CallOptions = {}
  ): Promise<ProtonResponse> {
    return this.call(operationId, options);
  };
}

/** Convenience factory mirroring `new ProtonClient(options)`. */
export function createClient(options: ClientOptions = {}): ProtonClient {
  return new ProtonClient(options);
}
