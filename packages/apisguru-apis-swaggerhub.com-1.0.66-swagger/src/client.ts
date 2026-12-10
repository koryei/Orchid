/**
 * Zero-dependency TypeScript SDK for the SwaggerHub Registry API
 * (`apisguru-apis-swaggerhub.com-1.0.66-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type EndpointTuple = readonly [method: string, path: string, operationId: string];

/** 100% of the operations defined in the SwaggerHub Registry OpenAPI document. */
const ENDPOINTS: readonly EndpointTuple[] = [
  ["GET", "/apis", "searchApis"],
  ["GET", "/apis/{owner}", "getOwnerApis"],
  ["DELETE", "/apis/{owner}/{api}", "deleteApi"],
  ["GET", "/apis/{owner}/{api}", "getApiVersions"],
  ["POST", "/apis/{owner}/{api}", "saveDefinition"],
  ["POST", "/apis/{owner}/{api}/rename", "renameApi"],
  ["GET", "/apis/{owner}/{api}/settings/default", "getApiDefaultVersion"],
  ["PUT", "/apis/{owner}/{api}/settings/default", "setApiDefaultVersion"],
  ["DELETE", "/apis/{owner}/{api}/{version}", "deleteApiVersion"],
  ["GET", "/apis/{owner}/{api}/{version}", "getDefinition"],
  ["POST", "/apis/{owner}/{api}/{version}/clone", "cloneApi"],
  ["GET", "/apis/{owner}/{api}/{version}/comments", "getApiCommentsV2"],
  ["POST", "/apis/{owner}/{api}/{version}/comments", "addApiCommentV2"],
  ["POST", "/apis/{owner}/{api}/{version}/comments/batch", "updateApiCommentsV2"],
  ["DELETE", "/apis/{owner}/{api}/{version}/comments/{comment}", "deleteApiCommentV2"],
  ["PATCH", "/apis/{owner}/{api}/{version}/comments/{comment}", "updateApiCommentV2"],
  ["POST", "/apis/{owner}/{api}/{version}/comments/{comment}/replies", "addApiCommentReplyV2"],
  ["DELETE", "/apis/{owner}/{api}/{version}/comments/{comment}/replies/{reply}", "deleteApiCommentReplyV2"],
  ["PATCH", "/apis/{owner}/{api}/{version}/comments/{comment}/replies/{reply}", "updateApiCommentReplyV2"],
  ["PUT", "/apis/{owner}/{api}/{version}/comments/{comment}/status/{status}", "setApiCommentStatusV2"],
  ["POST", "/apis/{owner}/{api}/{version}/fork", "forkApi"],
  ["GET", "/apis/{owner}/{api}/{version}/integrations", "getIntegrations"],
  ["POST", "/apis/{owner}/{api}/{version}/integrations", "createIntegration"],
  ["DELETE", "/apis/{owner}/{api}/{version}/integrations/{integrationId}", "deleteIntegration"],
  ["GET", "/apis/{owner}/{api}/{version}/integrations/{integrationId}", "getIntegrationById"],
  ["PATCH", "/apis/{owner}/{api}/{version}/integrations/{integrationId}", "patchIntegration"],
  ["PUT", "/apis/{owner}/{api}/{version}/integrations/{integrationId}", "updateIntegration"],
  ["POST", "/apis/{owner}/{api}/{version}/integrations/{integrationId}/execute", "executeIntegration"],
  ["GET", "/apis/{owner}/{api}/{version}/settings/lifecycle", "getLifecycleSettings"],
  ["PUT", "/apis/{owner}/{api}/{version}/settings/lifecycle", "setLifecycleSettings"],
  ["GET", "/apis/{owner}/{api}/{version}/settings/private", "getPrivateSettings"],
  ["PUT", "/apis/{owner}/{api}/{version}/settings/private", "setPrivateSettings"],
  ["GET", "/apis/{owner}/{api}/{version}/standardization", "getStandardizationErrors"],
  ["GET", "/apis/{owner}/{api}/{version}/swagger.json", "getJsonDefinition"],
  ["GET", "/apis/{owner}/{api}/{version}/swagger.yaml", "getYamlDefinition"],
  ["GET", "/apis/{owner}/{api}/{version}/validation", "getValidation"],
  ["GET", "/domains", "searchDomains"],
  ["GET", "/domains/{owner}", "getOwnerDomains"],
  ["DELETE", "/domains/{owner}/{domain}", "deleteDomain"],
  ["GET", "/domains/{owner}/{domain}", "getDomainVersions"],
  ["POST", "/domains/{owner}/{domain}", "saveDomainDefinition"],
  ["POST", "/domains/{owner}/{domain}/rename", "renameDomain"],
  ["GET", "/domains/{owner}/{domain}/settings/default", "getDomainDefaultVersion"],
  ["PUT", "/domains/{owner}/{domain}/settings/default", "setDomainDefaultVersion"],
  ["DELETE", "/domains/{owner}/{domain}/{version}", "deleteDomainVersion"],
  ["GET", "/domains/{owner}/{domain}/{version}", "getDomainDefinition"],
  ["POST", "/domains/{owner}/{domain}/{version}/clone", "cloneDomain"],
  ["GET", "/domains/{owner}/{domain}/{version}/comments", "getDomainCommentsV2"],
  ["POST", "/domains/{owner}/{domain}/{version}/comments", "addDomainCommentV2"],
  ["POST", "/domains/{owner}/{domain}/{version}/comments/batch", "updateDomainCommentsV2"],
  ["DELETE", "/domains/{owner}/{domain}/{version}/comments/{comment}", "deleteDomainCommentV2"],
  ["PATCH", "/domains/{owner}/{domain}/{version}/comments/{comment}", "updateDomainCommentV2"],
  ["POST", "/domains/{owner}/{domain}/{version}/comments/{comment}/replies", "addDomainCommentReplyV2"],
  ["DELETE", "/domains/{owner}/{domain}/{version}/comments/{comment}/replies/{reply}", "deleteDomainCommentReplyV2"],
  ["PATCH", "/domains/{owner}/{domain}/{version}/comments/{comment}/replies/{reply}", "updateDomainCommentReplyV2"],
  ["PUT", "/domains/{owner}/{domain}/{version}/comments/{comment}/status/{status}", "setDomainCommentStatusV2"],
  ["GET", "/domains/{owner}/{domain}/{version}/domain.json", "getDomainJsonDefinition"],
  ["GET", "/domains/{owner}/{domain}/{version}/domain.yaml", "getDomainYamlDefinition"],
  ["POST", "/domains/{owner}/{domain}/{version}/fork", "forkDomain"],
  ["GET", "/domains/{owner}/{domain}/{version}/settings/lifecycle", "getDomainLifecycleSettings"],
  ["PUT", "/domains/{owner}/{domain}/{version}/settings/lifecycle", "setDomainLifecycleSettings"],
  ["GET", "/domains/{owner}/{domain}/{version}/settings/private", "getDomainPrivateSettings"],
  ["PUT", "/domains/{owner}/{domain}/{version}/settings/private", "setDomainPrivateSettings"],
  ["GET", "/projects", "getUserProjects"],
  ["GET", "/projects/{owner}", "getOrgProjectsV2"],
  ["POST", "/projects/{owner}", "createProject"],
  ["DELETE", "/projects/{owner}/{projectId}", "deleteProjectV2"],
  ["GET", "/projects/{owner}/{projectId}", "getProjectV2"],
  ["PUT", "/projects/{owner}/{projectId}", "saveProjectV2"],
  ["GET", "/projects/{owner}/{projectId}/members", "getProjectMembersV2"],
  ["PUT", "/projects/{owner}/{projectId}/members", "updateProjectMembersV2"],
  ["PUT", "/projects/{owner}/{projectId}/{specType}/{name}", "addSpecToProjectV2"],
  ["GET", "/specs", "searchApisAndDomains"],
  ["GET", "/templates", "getTemplates"],
  ["DELETE", "/templates/{owner}/{templateId}", "deleteTemplate"],
  ["GET", "/templates/{owner}/{templateId}", "getTemplateVersions"],
  ["POST", "/templates/{owner}/{templateId}", "saveTemplateDefinition"],
  ["POST", "/templates/{owner}/{templateId}/rename", "renameTemplate"],
  ["DELETE", "/templates/{owner}/{templateId}/{version}", "deleteTemplateVersion"],
  ["GET", "/templates/{owner}/{templateId}/{version}", "getTemplateDefinition"],
  ["GET", "/templates/{owner}/{templateId}/{version}/comments", "getTemplateComments"],
  ["POST", "/templates/{owner}/{templateId}/{version}/comments/batch", "updateTemplateComments"],
  ["POST", "/templates/{owner}/{templateId}/{version}/fork", "forkTemplate"],
  ["GET", "/templates/{owner}/{templateId}/{version}/settings/lifecycle", "getTemplateLifecycleSettings"],
  ["PUT", "/templates/{owner}/{templateId}/{version}/settings/lifecycle", "setTemplateLifecycleSettings"],
  ["GET", "/templates/{owner}/{templateId}/{version}/settings/private", "getTemplatePrivateSettings"],
  ["PUT", "/templates/{owner}/{templateId}/{version}/settings/private", "setTemplatePrivateSettings"],
];

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Values substituted into `{placeholders}` of an endpoint path. */
export type PathValues = Readonly<Record<string, string>>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.op}. */
export interface OpParams {
  readonly path?: PathValues;
  readonly query?: Query;
  readonly body?: unknown;
  readonly contentType?: string;
  readonly options?: RequestOptions;
}

/** Callable form of one operation. */
export type OperationFn = <T = unknown>(params?: OpParams) => Promise<T>;

/** Every operation of the API, keyed by `operationId`. */
export type Operations = Readonly<Record<string, OperationFn>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the SwaggerHub SaaS server. */
  readonly baseUrl?: string;
  /** SwaggerHub API key sent in the `Authorization` header. */
  readonly apiKey?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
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

const DEFAULT_BASE_URL = "https://api.swaggerhub.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function decodeBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Substitute `{name}` placeholders of a path template, rejecting traversal values. */
export function fillPath(template: string, values: PathValues = {}): string {
  return template.replace(PATH_PARAM, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (value.includes("/") || value.includes("\\") || value.includes("..") || /[\r\n]/.test(value)) {
      throw new Error(`Invalid path parameter "${name}": ${value}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the SwaggerHub Registry API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SWAGGERHUB_API_KEY });
 * const versions = await client.op("getApiVersions", { path: { owner: "acme", api: "petstore" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly operations: Operations;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const ops: Record<string, OperationFn> = {};
    for (const [, , operationId] of ENDPOINTS) {
      ops[operationId] = <T>(params: OpParams = {}): Promise<T> => this.op<T>(operationId, params);
    }
    this.operations = ops;
  }

  /** Look up the manifest entry of an operation. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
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

  /** Invoke one operation by its `operationId`. */
  async op<T = unknown>(operationId: string, params: OpParams = {}): Promise<T> {
    const spec = this.endpoint(operationId);
    return this.request<T>(spec.method, fillPath(spec.path, params.path), params);
  }

  private async request<T>(method: string, path: string, params: OpParams): Promise<T> {
    const url = this.buildUrl(path, params.query);
    const body =
      params.body === undefined
        ? undefined
        : typeof params.body === "string"
          ? params.body
          : JSON.stringify(params.body);
    const contentType = params.contentType ?? "application/json";

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        if (body !== undefined) {
          headers.set("Content-Type", contentType);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const payload = decodeBody(await response.text());

        if (response.ok) {
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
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
        params.options?.signal?.removeEventListener("abort", forwardAbort);
      }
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
