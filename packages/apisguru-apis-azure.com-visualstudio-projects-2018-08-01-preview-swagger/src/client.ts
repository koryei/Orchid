/**
 * Zero-dependency TypeScript SDK for the Azure Visual Studio Projects resource
 * provider (`Microsoft.VisualStudio` `2018-08-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Visual Studio Projects OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
    operationId: "Projects_ListByAccountResource",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic Azure Resource Manager resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Defines the authorization type and its parameters. */
export interface Authorization {
  readonly authorizationType: "authorizationToken" | "personalAccessToken";
  readonly parameters?: Record<string, string>;
}

/** Defines a code repository used by a pipeline bootstrap configuration. */
export interface CodeRepository {
  readonly authorization?: Authorization;
  readonly defaultBranch: string;
  readonly id: string;
  readonly properties?: Record<string, string>;
  readonly repositoryType: "gitHub" | "vstsGit";
}

/** Defines a code repository referenced by a legacy pipeline template. */
export interface CodeRepositoryLegacy {
  readonly authorizationReference?: string;
  readonly defaultBranch: string;
  readonly id: string;
  readonly properties?: Record<string, string>;
  readonly repositoryType: "gitHub" | "vstsGit";
}

/** Defines the source application for a Visual Studio Team Services pipeline. */
export interface ApplicationSource {
  readonly applicationConfiguration?: Record<string, string>;
  readonly applicationType: "AspDotNet" | "AspDotNetCore" | "NodeJs";
  readonly sourceType: "CodeTemplate" | "CodeRepository";
}

/** Defines the source application when it is a code template. */
export interface CodeTemplateApplicationSource extends ApplicationSource {
  readonly sourceType: "CodeTemplate";
}

/** Defines the source application when it resides in a code repository. */
export interface CodeRepositoryApplicationSource extends ApplicationSource {
  readonly sourceType: "CodeRepository";
  readonly repository: CodeRepositoryLegacy;
}

/** Defines a single resource used as target for a pipeline. */
export interface TargetResource {
  readonly authorizationReference?: string;
  readonly id: string;
  readonly role: string;
}

/** Defines the target resources for a pipeline. */
export interface ApplicationTarget {
  readonly resources: readonly TargetResource[];
  readonly targetType: "WindowsAppService";
}

/** Defines a VSTS pipeline template. */
export interface PipelineTemplateLegacy {
  readonly applicationSource: ApplicationSource;
  readonly applicationTarget: ApplicationTarget;
  readonly authorizationDetails: Record<string, Authorization>;
}

/** Defines bootstrap configuration for a CI/CD pipeline. */
export interface PipelineBootstrapConfiguration {
  readonly name: string;
  readonly repository?: CodeRepository;
  readonly templateId: string;
  readonly templateParameters?: Record<string, string>;
}

/** Kind of project resource. */
export type ProjectResourceKind = "project" | "bootstrappedProject";

/** Process template used by the Team Services project. */
export type ProcessTemplate = "Scrum" | "Agile" | "Cmmi";

/** Version control used for the default repository created in the project. */
export type VersionControlOption = "Git" | "Tfvc";

/** Defines the custom properties of a project resource. */
export interface ProjectResourceProperties {
  readonly bootstrapPipelineTemplate?: PipelineTemplateLegacy;
  readonly ownerUpn?: string;
  readonly pipelineBootstrapConfigurations?: readonly PipelineBootstrapConfiguration[];
  readonly processTemplateId?: ProcessTemplate;
  readonly tfsUniqueIdentifier?: string;
  readonly versionControlOption?: VersionControlOption;
}

/** A Visual Studio Team Services project resource. */
export interface ProjectResource extends Resource {
  readonly kind?: ProjectResourceKind;
  readonly properties?: ProjectResourceProperties;
}

/** The response to a request to list project resources in an account. */
export interface ProjectResourceListResult {
  readonly value?: readonly ProjectResource[];
}

/** The parameters used to update a project resource. */
export interface ProjectResourceUpdateParameters {
  readonly properties?: {
    readonly pipelineBootstrapConfigurations?: readonly PipelineBootstrapConfiguration[];
  };
  readonly tags?: Record<string, string>;
}

/** Path parameters identifying a Team Services account. */
export interface AccountResourceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly rootResourceName: string;
  /** `api-version` query value; defaults to the client value. */
  readonly apiVersion?: string;
}

/** Path parameters identifying one project inside an account. */
export interface ProjectResourceParams extends AccountResourceParams {
  readonly resourceName: string;
}

/** Path parameters plus the optional `validating` query flag. */
export interface CreateOrUpdateParams extends ProjectResourceParams {
  readonly validating?: string;
}

/** Constructor options for {@link VisualStudioProjectsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-08-01-preview`. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-08-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ACCOUNT_SEGMENT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project";

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly jsonBody?: unknown;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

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

function accountPath(params: AccountResourceParams): string {
  return ACCOUNT_SEGMENT.replace("{subscriptionId}", encodeURIComponent(rejectUnsafe(params.subscriptionId, "subscriptionId")))
    .replace("{resourceGroupName}", encodeURIComponent(rejectUnsafe(params.resourceGroupName, "resourceGroupName")))
    .replace("{rootResourceName}", encodeURIComponent(rejectUnsafe(params.rootResourceName, "rootResourceName")));
}

function projectPath(params: ProjectResourceParams): string {
  return `${accountPath(params)}/${encodeURIComponent(rejectUnsafe(params.resourceName, "resourceName"))}`;
}

/**
 * Typed client for the Azure Visual Studio Projects resource provider.
 *
 * @example
 * const client = new VisualStudioProjectsClient({ token });
 * const projects = await client.listByAccountResource({
 *   subscriptionId,
 *   resourceGroupName: "VS-Example-Group",
 *   rootResourceName: "ExampleAccount",
 * });
 */
export class VisualStudioProjectsClient {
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

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** `GET .../project` - list every project resource of a Team Services account. */
  async listByAccountResource(
    params: AccountResourceParams,
    options: RequestOptions = {}
  ): Promise<ProjectResourceListResult> {
    return this.send<ProjectResourceListResult>("GET", accountPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
  }

  /** `GET .../project/{resourceName}` - details of one project resource. */
  async get(params: ProjectResourceParams, options: RequestOptions = {}): Promise<ProjectResource> {
    return this.send<ProjectResource>("GET", projectPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      signal: options.signal,
    });
  }

  /** `PATCH .../project/{resourceName}` - update the tags of a project resource. */
  async update(
    params: ProjectResourceParams,
    body: ProjectResourceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    return this.send<ProjectResource>("PATCH", projectPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      jsonBody: body,
      signal: options.signal,
    });
  }

  /** `PUT .../project/{resourceName}` - create or update a project resource. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    body: ProjectResource,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    return this.send<ProjectResource>("PUT", projectPath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion, validating: params.validating },
      jsonBody: body,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, options.query);
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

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

/** Convenience factory mirroring `new VisualStudioProjectsClient(options)`. */
export function createClient(options: ClientOptions = {}): VisualStudioProjectsClient {
  return new VisualStudioProjectsClient(options);
}
