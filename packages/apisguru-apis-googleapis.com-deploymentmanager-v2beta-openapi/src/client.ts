/**
 * Zero-dependency TypeScript SDK for the Google Cloud Deployment Manager v2beta API.
 *
 * Pure Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`), so it
 * runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type JsonObject = { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = { readonly [key: string]: QueryValue };

export type PathParams = { readonly [key: string]: string };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Google API "create" policy used when inserting deployments. */
export type CreatePolicy = "CREATE_OR_ACQUIRE" | "ACQUIRE" | "CREATE";

/** Google API "delete" policy used when deleting deployments. */
export type DeletePolicy = "DELETE" | "ABANDON";

/** Pagination and partial-response knobs shared by every list operation. */
export interface ListQuery {
  readonly filter?: string;
  readonly maxResults?: number;
  readonly orderBy?: string;
  readonly pageToken?: string;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

export interface InsertDeploymentQuery {
  readonly createPolicy?: CreatePolicy;
  readonly preview?: boolean;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

export interface PatchDeploymentQuery {
  readonly createPolicy?: CreatePolicy;
  readonly deletePolicy?: DeletePolicy;
  readonly preview?: boolean;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

export interface DeleteDeploymentQuery {
  readonly deletePolicy?: DeletePolicy;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

export interface GetIamPolicyQuery {
  readonly optionsRequestedPolicyVersion?: number;
  readonly fields?: string;
  readonly prettyPrint?: boolean;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: Json;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const DEFAULT_BASE_URL = "https://deploymentmanager.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): Json | undefined {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function compactQuery(query?: QueryParams): QueryParams | undefined {
  if (!query) return undefined;
  const out: { [key: string]: QueryValue } = {};
  let count = 0;
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      out[key] = value;
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

function listQuery(query?: ListQuery): QueryParams | undefined {
  if (!query) return undefined;
  return compactQuery({
    filter: query.filter,
    maxResults: query.maxResults,
    orderBy: query.orderBy,
    pageToken: query.pageToken,
    fields: query.fields,
    prettyPrint: query.prettyPrint,
  });
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodePathSegment(name, value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  const safeQuery = compactQuery(query);
  if (safeQuery) {
    for (const [key, value] of Object.entries(safeQuery)) {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

const API_ROOT = "/deploymentmanager/v2beta/projects/{project}/global";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${API_ROOT}/compositeTypes`, operationId: "deploymentmanager.compositeTypes.list" },
  { method: "POST", path: `${API_ROOT}/compositeTypes`, operationId: "deploymentmanager.compositeTypes.insert" },
  { method: "DELETE", path: `${API_ROOT}/compositeTypes/{compositeType}`, operationId: "deploymentmanager.compositeTypes.delete" },
  { method: "GET", path: `${API_ROOT}/compositeTypes/{compositeType}`, operationId: "deploymentmanager.compositeTypes.get" },
  { method: "PATCH", path: `${API_ROOT}/compositeTypes/{compositeType}`, operationId: "deploymentmanager.compositeTypes.patch" },
  { method: "PUT", path: `${API_ROOT}/compositeTypes/{compositeType}`, operationId: "deploymentmanager.compositeTypes.update" },
  { method: "GET", path: `${API_ROOT}/deployments`, operationId: "deploymentmanager.deployments.list" },
  { method: "POST", path: `${API_ROOT}/deployments`, operationId: "deploymentmanager.deployments.insert" },
  { method: "DELETE", path: `${API_ROOT}/deployments/{deployment}`, operationId: "deploymentmanager.deployments.delete" },
  { method: "GET", path: `${API_ROOT}/deployments/{deployment}`, operationId: "deploymentmanager.deployments.get" },
  { method: "PATCH", path: `${API_ROOT}/deployments/{deployment}`, operationId: "deploymentmanager.deployments.patch" },
  { method: "PUT", path: `${API_ROOT}/deployments/{deployment}`, operationId: "deploymentmanager.deployments.update" },
  { method: "POST", path: `${API_ROOT}/deployments/{deployment}/cancelPreview`, operationId: "deploymentmanager.deployments.cancelPreview" },
  { method: "GET", path: `${API_ROOT}/deployments/{deployment}/manifests`, operationId: "deploymentmanager.manifests.list" },
  { method: "GET", path: `${API_ROOT}/deployments/{deployment}/manifests/{manifest}`, operationId: "deploymentmanager.manifests.get" },
  { method: "GET", path: `${API_ROOT}/deployments/{deployment}/resources`, operationId: "deploymentmanager.resources.list" },
  { method: "GET", path: `${API_ROOT}/deployments/{deployment}/resources/{resource}`, operationId: "deploymentmanager.resources.get" },
  { method: "POST", path: `${API_ROOT}/deployments/{deployment}/stop`, operationId: "deploymentmanager.deployments.stop" },
  { method: "GET", path: `${API_ROOT}/deployments/{resource}/getIamPolicy`, operationId: "deploymentmanager.deployments.getIamPolicy" },
  { method: "POST", path: `${API_ROOT}/deployments/{resource}/setIamPolicy`, operationId: "deploymentmanager.deployments.setIamPolicy" },
  { method: "POST", path: `${API_ROOT}/deployments/{resource}/testIamPermissions`, operationId: "deploymentmanager.deployments.testIamPermissions" },
  { method: "GET", path: `${API_ROOT}/operations`, operationId: "deploymentmanager.operations.list" },
  { method: "GET", path: `${API_ROOT}/operations/{operation}`, operationId: "deploymentmanager.operations.get" },
  { method: "GET", path: `${API_ROOT}/typeProviders`, operationId: "deploymentmanager.typeProviders.list" },
  { method: "POST", path: `${API_ROOT}/typeProviders`, operationId: "deploymentmanager.typeProviders.insert" },
  { method: "DELETE", path: `${API_ROOT}/typeProviders/{typeProvider}`, operationId: "deploymentmanager.typeProviders.delete" },
  { method: "GET", path: `${API_ROOT}/typeProviders/{typeProvider}`, operationId: "deploymentmanager.typeProviders.get" },
  { method: "PATCH", path: `${API_ROOT}/typeProviders/{typeProvider}`, operationId: "deploymentmanager.typeProviders.patch" },
  { method: "PUT", path: `${API_ROOT}/typeProviders/{typeProvider}`, operationId: "deploymentmanager.typeProviders.update" },
  { method: "GET", path: `${API_ROOT}/typeProviders/{typeProvider}/types`, operationId: "deploymentmanager.typeProviders.listTypes" },
  { method: "GET", path: `${API_ROOT}/typeProviders/{typeProvider}/types/{type}`, operationId: "deploymentmanager.typeProviders.getType" },
  { method: "GET", path: `${API_ROOT}/types`, operationId: "deploymentmanager.types.list" },
];

export class DeploymentManagerClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly defaultQuery: QueryParams | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 100;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
    this.defaultQuery = config.apiKey ? { key: assertSafeHeader("X-Goog-Api-Key", config.apiKey) } : undefined;
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const query: QueryParams | undefined = compactQuery({ ...this.defaultQuery, ...options?.query });
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Deployment Manager request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  // --- compositeTypes -----------------------------------------------------

  compositeTypesList(project: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/compositeTypes`, { project }, { query: listQuery(query) });
  }

  compositeTypesInsert(project: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/compositeTypes`, { project }, { query: listQuery(query), body });
  }

  compositeTypesDelete(project: string, compositeType: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("DELETE", `${API_ROOT}/compositeTypes/{compositeType}`, { project, compositeType }, {
      query: listQuery(query),
    });
  }

  compositeTypesGet(project: string, compositeType: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/compositeTypes/{compositeType}`, { project, compositeType }, {
      query: listQuery(query),
    });
  }

  compositeTypesPatch(project: string, compositeType: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("PATCH", `${API_ROOT}/compositeTypes/{compositeType}`, { project, compositeType }, {
      query: listQuery(query),
      body,
    });
  }

  compositeTypesUpdate(project: string, compositeType: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("PUT", `${API_ROOT}/compositeTypes/{compositeType}`, { project, compositeType }, {
      query: listQuery(query),
      body,
    });
  }

  // --- deployments --------------------------------------------------------

  deploymentsList(project: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/deployments`, { project }, { query: listQuery(query) });
  }

  deploymentsInsert(project: string, body?: Json, query?: InsertDeploymentQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/deployments`, { project }, {
      query: compactQuery({
        createPolicy: query?.createPolicy,
        preview: query?.preview,
        fields: query?.fields,
        prettyPrint: query?.prettyPrint,
      }),
      body,
    });
  }

  deploymentsDelete(project: string, deployment: string, query?: DeleteDeploymentQuery): Promise<Json> {
    return this.request<Json>("DELETE", `${API_ROOT}/deployments/{deployment}`, { project, deployment }, {
      query: compactQuery({
        deletePolicy: query?.deletePolicy,
        fields: query?.fields,
        prettyPrint: query?.prettyPrint,
      }),
    });
  }

  deploymentsGet(project: string, deployment: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/deployments/{deployment}`, { project, deployment }, {
      query: listQuery(query),
    });
  }

  deploymentsPatch(project: string, deployment: string, body?: Json, query?: PatchDeploymentQuery): Promise<Json> {
    return this.request<Json>("PATCH", `${API_ROOT}/deployments/{deployment}`, { project, deployment }, {
      query: compactQuery({
        createPolicy: query?.createPolicy,
        deletePolicy: query?.deletePolicy,
        preview: query?.preview,
        fields: query?.fields,
        prettyPrint: query?.prettyPrint,
      }),
      body,
    });
  }

  deploymentsUpdate(project: string, deployment: string, body?: Json, query?: PatchDeploymentQuery): Promise<Json> {
    return this.request<Json>("PUT", `${API_ROOT}/deployments/{deployment}`, { project, deployment }, {
      query: compactQuery({
        createPolicy: query?.createPolicy,
        deletePolicy: query?.deletePolicy,
        preview: query?.preview,
        fields: query?.fields,
        prettyPrint: query?.prettyPrint,
      }),
      body,
    });
  }

  deploymentsCancelPreview(project: string, deployment: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/deployments/{deployment}/cancelPreview`, { project, deployment }, {
      query: listQuery(query),
      body,
    });
  }

  deploymentsStop(project: string, deployment: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/deployments/{deployment}/stop`, { project, deployment }, {
      query: listQuery(query),
      body,
    });
  }

  deploymentsGetIamPolicy(project: string, resource: string, query?: GetIamPolicyQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/deployments/{resource}/getIamPolicy`, { project, resource }, {
      query: compactQuery({
        optionsRequestedPolicyVersion: query?.optionsRequestedPolicyVersion,
        fields: query?.fields,
        prettyPrint: query?.prettyPrint,
      }),
    });
  }

  deploymentsSetIamPolicy(project: string, resource: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/deployments/{resource}/setIamPolicy`, { project, resource }, {
      query: listQuery(query),
      body,
    });
  }

  deploymentsTestIamPermissions(project: string, resource: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/deployments/{resource}/testIamPermissions`, { project, resource }, {
      query: listQuery(query),
      body,
    });
  }

  // --- manifests ----------------------------------------------------------

  manifestsList(project: string, deployment: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/deployments/{deployment}/manifests`, { project, deployment }, {
      query: listQuery(query),
    });
  }

  manifestsGet(project: string, deployment: string, manifest: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>(
      "GET",
      `${API_ROOT}/deployments/{deployment}/manifests/{manifest}`,
      { project, deployment, manifest },
      { query: listQuery(query) }
    );
  }

  // --- resources ----------------------------------------------------------

  resourcesList(project: string, deployment: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/deployments/{deployment}/resources`, { project, deployment }, {
      query: listQuery(query),
    });
  }

  resourcesGet(project: string, deployment: string, resource: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>(
      "GET",
      `${API_ROOT}/deployments/{deployment}/resources/{resource}`,
      { project, deployment, resource },
      { query: listQuery(query) }
    );
  }

  // --- operations ---------------------------------------------------------

  operationsList(project: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/operations`, { project }, { query: listQuery(query) });
  }

  operationsGet(project: string, operation: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/operations/{operation}`, { project, operation }, {
      query: listQuery(query),
    });
  }

  // --- typeProviders ------------------------------------------------------

  typeProvidersList(project: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/typeProviders`, { project }, { query: listQuery(query) });
  }

  typeProvidersInsert(project: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("POST", `${API_ROOT}/typeProviders`, { project }, { query: listQuery(query), body });
  }

  typeProvidersDelete(project: string, typeProvider: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("DELETE", `${API_ROOT}/typeProviders/{typeProvider}`, { project, typeProvider }, {
      query: listQuery(query),
    });
  }

  typeProvidersGet(project: string, typeProvider: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/typeProviders/{typeProvider}`, { project, typeProvider }, {
      query: listQuery(query),
    });
  }

  typeProvidersPatch(project: string, typeProvider: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("PATCH", `${API_ROOT}/typeProviders/{typeProvider}`, { project, typeProvider }, {
      query: listQuery(query),
      body,
    });
  }

  typeProvidersUpdate(project: string, typeProvider: string, body?: Json, query?: ListQuery): Promise<Json> {
    return this.request<Json>("PUT", `${API_ROOT}/typeProviders/{typeProvider}`, { project, typeProvider }, {
      query: listQuery(query),
      body,
    });
  }

  typeProvidersListTypes(project: string, typeProvider: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/typeProviders/{typeProvider}/types`, { project, typeProvider }, {
      query: listQuery(query),
    });
  }

  typeProvidersGetType(project: string, typeProvider: string, type: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>(
      "GET",
      `${API_ROOT}/typeProviders/{typeProvider}/types/{type}`,
      { project, typeProvider, type },
      { query: listQuery(query) }
    );
  }

  // --- types --------------------------------------------------------------

  typesList(project: string, query?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", `${API_ROOT}/types`, { project }, { query: listQuery(query) });
  }
}

export function createClient(config: ClientConfig = {}): DeploymentManagerClient {
  return new DeploymentManagerClient(config);
}
