/**
 * Zero-dependency TypeScript SDK for the LUIS Programmatic API v2.0
 * (`apisguru-apis-azure.com-cognitiveservices-luis-programmatic-v2.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Arbitrary JSON value exchanged with the API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/apps/", operationId: "Apps_List" },
  { method: "POST", path: "/apps/", operationId: "Apps_Add" },
  { method: "GET", path: "/apps/assistants", operationId: "Apps_ListCortanaEndpoints" },
  { method: "GET", path: "/apps/cultures", operationId: "Apps_ListSupportedCultures" },
  { method: "GET", path: "/apps/customprebuiltdomains", operationId: "Apps_ListAvailableCustomPrebuiltDomains" },
  { method: "POST", path: "/apps/customprebuiltdomains", operationId: "Apps_AddCustomPrebuiltDomain" },
  {
    method: "GET",
    path: "/apps/customprebuiltdomains/{culture}",
    operationId: "Apps_ListAvailableCustomPrebuiltDomainsForCulture",
  },
  { method: "GET", path: "/apps/domains", operationId: "Apps_ListDomains" },
  { method: "POST", path: "/apps/import", operationId: "Apps_Import" },
  { method: "GET", path: "/apps/usagescenarios", operationId: "Apps_ListUsageScenarios" },
  { method: "DELETE", path: "/apps/{appId}", operationId: "Apps_Delete" },
  { method: "GET", path: "/apps/{appId}", operationId: "Apps_Get" },
  { method: "PUT", path: "/apps/{appId}", operationId: "Apps_Update" },
  { method: "GET", path: "/apps/{appId}/endpoints", operationId: "Apps_ListEndpoints" },
  { method: "DELETE", path: "/apps/{appId}/permissions", operationId: "Permissions_Delete" },
  { method: "GET", path: "/apps/{appId}/permissions", operationId: "Permissions_List" },
  { method: "POST", path: "/apps/{appId}/permissions", operationId: "Permissions_Add" },
  { method: "PUT", path: "/apps/{appId}/permissions", operationId: "Permissions_Update" },
  { method: "POST", path: "/apps/{appId}/publish", operationId: "Apps_Publish" },
  { method: "GET", path: "/apps/{appId}/querylogs", operationId: "Apps_DownloadQueryLogs" },
  { method: "GET", path: "/apps/{appId}/settings", operationId: "Apps_GetSettings" },
  { method: "PUT", path: "/apps/{appId}/settings", operationId: "Apps_UpdateSettings" },
  { method: "GET", path: "/apps/{appId}/versions", operationId: "Versions_List" },
  { method: "POST", path: "/apps/{appId}/versions/import", operationId: "Versions_Import" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/", operationId: "Versions_Delete" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/", operationId: "Versions_Get" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/", operationId: "Versions_Update" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/clone", operationId: "Versions_Clone" },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/closedlists",
    operationId: "Model_ListClosedLists",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/closedlists",
    operationId: "Model_AddClosedList",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_DeleteClosedList",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_GetClosedList",
  },
  {
    method: "PATCH",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_PatchClosedList",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
    operationId: "Model_UpdateClosedList",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists",
    operationId: "Model_AddSubList",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}",
    operationId: "Model_DeleteSubList",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}",
    operationId: "Model_UpdateSubList",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/compositeentities",
    operationId: "Model_ListCompositeEntities",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/compositeentities",
    operationId: "Model_AddCompositeEntity",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
    operationId: "Model_DeleteCompositeEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
    operationId: "Model_GetCompositeEntity",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
    operationId: "Model_UpdateCompositeEntity",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children",
    operationId: "Model_AddCompositeEntityChild",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children/{cChildId}",
    operationId: "Model_DeleteCompositeEntityChild",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltdomains",
    operationId: "Model_AddCustomPrebuiltDomain",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltdomains/{domainName}",
    operationId: "Model_DeleteCustomPrebuiltDomain",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities",
    operationId: "Model_ListCustomPrebuiltEntities",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltentities",
    operationId: "Model_AddCustomPrebuiltEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltintents",
    operationId: "Model_ListCustomPrebuiltIntents",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltintents",
    operationId: "Model_AddCustomPrebuiltIntent",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/customprebuiltmodels",
    operationId: "Model_ListCustomPrebuiltModels",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/entities", operationId: "Model_ListEntities" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/entities", operationId: "Model_AddEntity" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}",
    operationId: "Model_DeleteEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}",
    operationId: "Model_GetEntity",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}",
    operationId: "Model_UpdateEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/suggest",
    operationId: "Model_GetEntitySuggestions",
  },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/example", operationId: "Examples_Add" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/examples", operationId: "Examples_List" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/examples", operationId: "Examples_Batch" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/examples/{exampleId}",
    operationId: "Examples_Delete",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/export", operationId: "Versions_Export" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/features", operationId: "Features_List" },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities",
    operationId: "Model_ListHierarchicalEntities",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities",
    operationId: "Model_AddHierarchicalEntity",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
    operationId: "Model_DeleteHierarchicalEntity",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
    operationId: "Model_GetHierarchicalEntity",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
    operationId: "Model_UpdateHierarchicalEntity",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children",
    operationId: "Model_AddHierarchicalEntityChild",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
    operationId: "Model_DeleteHierarchicalEntityChild",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
    operationId: "Model_GetHierarchicalEntityChild",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
    operationId: "Model_UpdateHierarchicalEntityChild",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/intents", operationId: "Model_ListIntents" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/intents", operationId: "Model_AddIntent" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}",
    operationId: "Model_DeleteIntent",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}",
    operationId: "Model_GetIntent",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}",
    operationId: "Model_UpdateIntent",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/suggest",
    operationId: "Model_GetIntentSuggestions",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/listprebuilts",
    operationId: "Model_ListPrebuiltEntities",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/models", operationId: "Model_ListModels" },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patterns",
    operationId: "Features_GetApplicationVersionPatternFeatures",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/patterns",
    operationId: "Features_CreatePatternFeature",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/patterns/{patternId}",
    operationId: "Features_DeletePatternFeature",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/patterns/{patternId}",
    operationId: "Features_GetPatternFeatureInfo",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/patterns/{patternId}",
    operationId: "Features_UpdatePatternFeature",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/phraselists",
    operationId: "Features_ListPhraseLists",
  },
  {
    method: "POST",
    path: "/apps/{appId}/versions/{versionId}/phraselists",
    operationId: "Features_AddPhraseList",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}",
    operationId: "Features_DeletePhraseList",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}",
    operationId: "Features_GetPhraseList",
  },
  {
    method: "PUT",
    path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}",
    operationId: "Features_UpdatePhraseList",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/prebuilts", operationId: "Model_ListPrebuilts" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/prebuilts", operationId: "Model_AddPrebuilt" },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{prebuiltId}",
    operationId: "Model_DeletePrebuilt",
  },
  {
    method: "GET",
    path: "/apps/{appId}/versions/{versionId}/prebuilts/{prebuiltId}",
    operationId: "Model_GetPrebuilt",
  },
  {
    method: "DELETE",
    path: "/apps/{appId}/versions/{versionId}/suggest",
    operationId: "Versions_DeleteUnlabelledUtterance",
  },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/train", operationId: "Train_GetStatus" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/train", operationId: "Train_TrainVersion" },
];

/** Path parameters accepted by {@link LuisClient.call}. */
export type PathParams = Record<string, string | number | boolean>;

/** Parameters accepted by {@link LuisClient.call}. */
export interface OpParams {
  /** Values substituted into the `{name}` placeholders of the path template. */
  path?: PathParams;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: Json | string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link LuisClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://azure.local/luis/api/v2.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.includes("%2e") ||
    raw.includes("%2E")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/** Page-window parameters shared by every list operation. */
export interface PageParams {
  skip?: number;
  take?: number;
}

/** Application-scoped parameters. */
export interface AppParams {
  appId: string;
}

/** Application version-scoped parameters. */
export interface VersionParams extends AppParams {
  versionId: string;
}

/** Closed-list model-scoped parameters. */
export interface ClosedListParams extends VersionParams {
  clEntityId: string;
}

/** Composite entity-scoped parameters. */
export interface CompositeParams extends VersionParams {
  cEntityId: string;
}

/** Hierarchical entity-scoped parameters. */
export interface HierarchicalParams extends VersionParams {
  hEntityId: string;
}

/** Intent-scoped parameters. */
export interface IntentParams extends VersionParams {
  intentId: string;
}

/** Entity-scoped parameters. */
export interface EntityParams extends VersionParams {
  entityId: string;
}

/** Pattern feature-scoped parameters. */
export interface PatternParams extends VersionParams {
  patternId: number;
}

/** Phraselist feature-scoped parameters. */
export interface PhraseListParams extends VersionParams {
  phraselistId: number;
}

/** Prebuilt entity-scoped parameters. */
export interface PrebuiltParams extends VersionParams {
  prebuiltId: string;
}

function pageQuery(page: PageParams): Record<string, QueryValue> {
  return { skip: page.skip, take: page.take };
}

function versionPath(p: VersionParams): PathParams {
  return { appId: p.appId, versionId: p.versionId };
}

function closedListPath(p: ClosedListParams): PathParams {
  return { ...versionPath(p), clEntityId: p.clEntityId };
}

function compositePath(p: CompositeParams): PathParams {
  return { ...versionPath(p), cEntityId: p.cEntityId };
}

function hierarchicalPath(p: HierarchicalParams): PathParams {
  return { ...versionPath(p), hEntityId: p.hEntityId };
}

function intentPath(p: IntentParams): PathParams {
  return { ...versionPath(p), intentId: p.intentId };
}

function entityPath(p: EntityParams): PathParams {
  return { ...versionPath(p), entityId: p.entityId };
}

function patternPath(p: PatternParams): PathParams {
  return { ...versionPath(p), patternId: p.patternId };
}

function phraseListPath(p: PhraseListParams): PathParams {
  return { ...versionPath(p), phraselistId: p.phraselistId };
}

function prebuiltPath(p: PrebuiltParams): PathParams {
  return { ...versionPath(p), prebuiltId: p.prebuiltId };
}

/**
 * Typed client for the LUIS Programmatic API v2.0.
 *
 * @example
 * const client = new LuisClient({ apiKey: process.env.LUIS_KEY });
 * const apps = await client.appsList({ take: 10 });
 */
export class LuisClient {
  readonly baseUrl: string;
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
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke an OpenAPI operation by its `operationId`. */
  async call<T = Json>(
    operationId: string,
    params: OpParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    params: OpParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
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
        if (this.apiKey) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        let body: string | undefined;
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = typeof params.body === "string" ? params.body : JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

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

  appsList(page: PageParams = {}, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_List", { query: pageQuery(page) }, options);
  }

  appsAdd(body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Add", { body }, options);
  }

  appsListCortanaEndpoints(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListCortanaEndpoints", {}, options);
  }

  appsListSupportedCultures(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListSupportedCultures", {}, options);
  }

  appsListAvailableCustomPrebuiltDomains(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListAvailableCustomPrebuiltDomains", {}, options);
  }

  appsAddCustomPrebuiltDomain(body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_AddCustomPrebuiltDomain", { body }, options);
  }

  appsListAvailableCustomPrebuiltDomainsForCulture(
    culture: string,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Apps_ListAvailableCustomPrebuiltDomainsForCulture", { path: { culture } }, options);
  }

  appsListDomains(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListDomains", {}, options);
  }

  appsImport(body: Json, appName?: string, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Import", { query: { appName }, body }, options);
  }

  appsListUsageScenarios(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListUsageScenarios", {}, options);
  }

  appsDelete(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Delete", { path: { appId: p.appId } }, options);
  }

  appsGet(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Get", { path: { appId: p.appId } }, options);
  }

  appsUpdate(p: AppParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Update", { path: { appId: p.appId }, body }, options);
  }

  appsListEndpoints(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListEndpoints", { path: { appId: p.appId } }, options);
  }

  permissionsDelete(p: AppParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Permissions_Delete", { path: { appId: p.appId }, body }, options);
  }

  permissionsList(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Permissions_List", { path: { appId: p.appId } }, options);
  }

  permissionsAdd(p: AppParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Permissions_Add", { path: { appId: p.appId }, body }, options);
  }

  permissionsUpdate(p: AppParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Permissions_Update", { path: { appId: p.appId }, body }, options);
  }

  appsPublish(p: AppParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Publish", { path: { appId: p.appId }, body }, options);
  }

  appsDownloadQueryLogs(p: AppParams, options?: RequestOptions): Promise<string> {
    return this.call<string>("Apps_DownloadQueryLogs", { path: { appId: p.appId } }, options);
  }

  appsGetSettings(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_GetSettings", { path: { appId: p.appId } }, options);
  }

  appsUpdateSettings(p: AppParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_UpdateSettings", { path: { appId: p.appId }, body }, options);
  }

  versionsList(p: AppParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_List", { path: { appId: p.appId }, query: pageQuery(p) }, options);
  }

  versionsImport(
    p: AppParams,
    body: Json,
    versionId?: string,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Versions_Import", { path: { appId: p.appId }, query: { versionId }, body }, options);
  }

  versionsDelete(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_Delete", { path: versionPath(p) }, options);
  }

  versionsGet(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_Get", { path: versionPath(p) }, options);
  }

  versionsUpdate(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_Update", { path: versionPath(p), body }, options);
  }

  versionsClone(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_Clone", { path: versionPath(p), body }, options);
  }

  modelListClosedLists(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListClosedLists", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  modelAddClosedList(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddClosedList", { path: versionPath(p), body }, options);
  }

  modelDeleteClosedList(p: ClosedListParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_DeleteClosedList", { path: closedListPath(p) }, options);
  }

  modelGetClosedList(p: ClosedListParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_GetClosedList", { path: closedListPath(p) }, options);
  }

  modelPatchClosedList(p: ClosedListParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_PatchClosedList", { path: closedListPath(p), body }, options);
  }

  modelUpdateClosedList(p: ClosedListParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_UpdateClosedList", { path: closedListPath(p), body }, options);
  }

  modelAddSubList(p: ClosedListParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddSubList", { path: closedListPath(p), body }, options);
  }

  modelDeleteSubList(
    p: ClosedListParams & { subListId: number },
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_DeleteSubList",
      { path: { ...closedListPath(p), subListId: p.subListId } },
      options
    );
  }

  modelUpdateSubList(
    p: ClosedListParams & { subListId: number },
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_UpdateSubList",
      { path: { ...closedListPath(p), subListId: p.subListId }, body },
      options
    );
  }

  modelListCompositeEntities(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call(
      "Model_ListCompositeEntities",
      { path: versionPath(p), query: pageQuery(p) },
      options
    );
  }

  modelAddCompositeEntity(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddCompositeEntity", { path: versionPath(p), body }, options);
  }

  modelDeleteCompositeEntity(p: CompositeParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_DeleteCompositeEntity", { path: compositePath(p) }, options);
  }

  modelGetCompositeEntity(p: CompositeParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_GetCompositeEntity", { path: compositePath(p) }, options);
  }

  modelUpdateCompositeEntity(p: CompositeParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_UpdateCompositeEntity", { path: compositePath(p), body }, options);
  }

  modelAddCompositeEntityChild(p: CompositeParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddCompositeEntityChild", { path: compositePath(p), body }, options);
  }

  modelDeleteCompositeEntityChild(
    p: CompositeParams & { cChildId: string },
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_DeleteCompositeEntityChild",
      { path: { ...compositePath(p), cChildId: p.cChildId } },
      options
    );
  }

  modelAddCustomPrebuiltDomain(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddCustomPrebuiltDomain", { path: versionPath(p), body }, options);
  }

  modelDeleteCustomPrebuiltDomain(
    p: VersionParams & { domainName: string },
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_DeleteCustomPrebuiltDomain",
      { path: { ...versionPath(p), domainName: p.domainName } },
      options
    );
  }

  modelListCustomPrebuiltEntities(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListCustomPrebuiltEntities", { path: versionPath(p) }, options);
  }

  modelAddCustomPrebuiltEntity(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddCustomPrebuiltEntity", { path: versionPath(p), body }, options);
  }

  modelListCustomPrebuiltIntents(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListCustomPrebuiltIntents", { path: versionPath(p) }, options);
  }

  modelAddCustomPrebuiltIntent(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddCustomPrebuiltIntent", { path: versionPath(p), body }, options);
  }

  modelListCustomPrebuiltModels(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListCustomPrebuiltModels", { path: versionPath(p) }, options);
  }

  modelListEntities(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListEntities", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  modelAddEntity(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddEntity", { path: versionPath(p), body }, options);
  }

  modelDeleteEntity(p: EntityParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_DeleteEntity", { path: entityPath(p) }, options);
  }

  modelGetEntity(p: EntityParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_GetEntity", { path: entityPath(p) }, options);
  }

  modelUpdateEntity(p: EntityParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_UpdateEntity", { path: entityPath(p), body }, options);
  }

  modelGetEntitySuggestions(p: EntityParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call(
      "Model_GetEntitySuggestions",
      { path: entityPath(p), query: { take: p.take } },
      options
    );
  }

  examplesAdd(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Examples_Add", { path: versionPath(p), body }, options);
  }

  examplesList(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Examples_List", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  examplesBatch(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Examples_Batch", { path: versionPath(p), body }, options);
  }

  examplesDelete(p: VersionParams & { exampleId: number }, options?: RequestOptions): Promise<Json> {
    return this.call(
      "Examples_Delete",
      { path: { ...versionPath(p), exampleId: p.exampleId } },
      options
    );
  }

  versionsExport(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_Export", { path: versionPath(p) }, options);
  }

  featuresList(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Features_List", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  modelListHierarchicalEntities(
    p: VersionParams & PageParams,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_ListHierarchicalEntities",
      { path: versionPath(p), query: pageQuery(p) },
      options
    );
  }

  modelAddHierarchicalEntity(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddHierarchicalEntity", { path: versionPath(p), body }, options);
  }

  modelDeleteHierarchicalEntity(p: HierarchicalParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_DeleteHierarchicalEntity", { path: hierarchicalPath(p) }, options);
  }

  modelGetHierarchicalEntity(p: HierarchicalParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_GetHierarchicalEntity", { path: hierarchicalPath(p) }, options);
  }

  modelUpdateHierarchicalEntity(
    p: HierarchicalParams,
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Model_UpdateHierarchicalEntity", { path: hierarchicalPath(p), body }, options);
  }

  modelAddHierarchicalEntityChild(
    p: HierarchicalParams,
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Model_AddHierarchicalEntityChild", { path: hierarchicalPath(p), body }, options);
  }

  modelDeleteHierarchicalEntityChild(
    p: HierarchicalParams & { hChildId: string },
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_DeleteHierarchicalEntityChild",
      { path: { ...hierarchicalPath(p), hChildId: p.hChildId } },
      options
    );
  }

  modelGetHierarchicalEntityChild(
    p: HierarchicalParams & { hChildId: string },
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_GetHierarchicalEntityChild",
      { path: { ...hierarchicalPath(p), hChildId: p.hChildId } },
      options
    );
  }

  modelUpdateHierarchicalEntityChild(
    p: HierarchicalParams & { hChildId: string },
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_UpdateHierarchicalEntityChild",
      { path: { ...hierarchicalPath(p), hChildId: p.hChildId }, body },
      options
    );
  }

  modelListIntents(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListIntents", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  modelAddIntent(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddIntent", { path: versionPath(p), body }, options);
  }

  modelDeleteIntent(
    p: IntentParams & { deleteUtterances?: boolean },
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Model_DeleteIntent",
      { path: intentPath(p), query: { deleteUtterances: p.deleteUtterances } },
      options
    );
  }

  modelGetIntent(p: IntentParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_GetIntent", { path: intentPath(p) }, options);
  }

  modelUpdateIntent(p: IntentParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_UpdateIntent", { path: intentPath(p), body }, options);
  }

  modelGetIntentSuggestions(p: IntentParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call(
      "Model_GetIntentSuggestions",
      { path: intentPath(p), query: { take: p.take } },
      options
    );
  }

  modelListPrebuiltEntities(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListPrebuiltEntities", { path: versionPath(p) }, options);
  }

  modelListModels(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListModels", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  featuresGetApplicationVersionPatternFeatures(
    p: VersionParams & PageParams,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call(
      "Features_GetApplicationVersionPatternFeatures",
      { path: versionPath(p), query: pageQuery(p) },
      options
    );
  }

  featuresCreatePatternFeature(
    p: VersionParams,
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Features_CreatePatternFeature", { path: versionPath(p), body }, options);
  }

  featuresDeletePatternFeature(p: PatternParams, options?: RequestOptions): Promise<Json> {
    return this.call("Features_DeletePatternFeature", { path: patternPath(p) }, options);
  }

  featuresGetPatternFeatureInfo(p: PatternParams, options?: RequestOptions): Promise<Json> {
    return this.call("Features_GetPatternFeatureInfo", { path: patternPath(p) }, options);
  }

  featuresUpdatePatternFeature(
    p: PatternParams,
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Features_UpdatePatternFeature", { path: patternPath(p), body }, options);
  }

  featuresListPhraseLists(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Features_ListPhraseLists", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  featuresAddPhraseList(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Features_AddPhraseList", { path: versionPath(p), body }, options);
  }

  featuresDeletePhraseList(p: PhraseListParams, options?: RequestOptions): Promise<Json> {
    return this.call("Features_DeletePhraseList", { path: phraseListPath(p) }, options);
  }

  featuresGetPhraseList(p: PhraseListParams, options?: RequestOptions): Promise<Json> {
    return this.call("Features_GetPhraseList", { path: phraseListPath(p) }, options);
  }

  featuresUpdatePhraseList(
    p: PhraseListParams,
    body: Json,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Features_UpdatePhraseList", { path: phraseListPath(p), body }, options);
  }

  modelListPrebuilts(p: VersionParams & PageParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_ListPrebuilts", { path: versionPath(p), query: pageQuery(p) }, options);
  }

  modelAddPrebuilt(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Model_AddPrebuilt", { path: versionPath(p), body }, options);
  }

  modelDeletePrebuilt(p: PrebuiltParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_DeletePrebuilt", { path: prebuiltPath(p) }, options);
  }

  modelGetPrebuilt(p: PrebuiltParams, options?: RequestOptions): Promise<Json> {
    return this.call("Model_GetPrebuilt", { path: prebuiltPath(p) }, options);
  }

  versionsDeleteUnlabelledUtterance(
    p: VersionParams,
    body: string,
    options?: RequestOptions
  ): Promise<Json> {
    return this.call("Versions_DeleteUnlabelledUtterance", { path: versionPath(p), body }, options);
  }

  trainGetStatus(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Train_GetStatus", { path: versionPath(p) }, options);
  }

  trainTrainVersion(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Train_TrainVersion", { path: versionPath(p) }, options);
  }
}

/** Convenience factory mirroring `new LuisClient(options)`. */
export function createClient(options: ClientOptions = {}): LuisClient {
  return new LuisClient(options);
}
