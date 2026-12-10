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
  { method: "GET", path: "/apps/customprebuiltdomains/{culture}", operationId: "Apps_ListAvailableCustomPrebuiltDomainsForCulture" },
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
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/closedlists", operationId: "Model_ListClosedLists" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/closedlists", operationId: "Model_AddClosedList" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}", operationId: "Model_DeleteClosedList" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}", operationId: "Model_GetClosedList" },
  { method: "PATCH", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}", operationId: "Model_PatchClosedList" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}", operationId: "Model_UpdateClosedList" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists", operationId: "Model_AddSubList" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}", operationId: "Model_DeleteSubList" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}", operationId: "Model_UpdateSubList" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/compositeentities", operationId: "Model_ListCompositeEntities" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/compositeentities", operationId: "Model_AddCompositeEntity" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}", operationId: "Model_DeleteCompositeEntity" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}", operationId: "Model_GetCompositeEntity" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}", operationId: "Model_UpdateCompositeEntity" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children", operationId: "Model_AddCompositeEntityChild" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children/{cChildId}", operationId: "Model_DeleteCompositeEntityChild" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/customprebuiltdomains", operationId: "Model_AddCustomPrebuiltDomain" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/customprebuiltdomains/{domainName}", operationId: "Model_DeleteCustomPrebuiltDomain" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/customprebuiltentities", operationId: "Model_ListCustomPrebuiltEntities" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/customprebuiltentities", operationId: "Model_AddCustomPrebuiltEntity" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/customprebuiltintents", operationId: "Model_ListCustomPrebuiltIntents" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/customprebuiltintents", operationId: "Model_AddCustomPrebuiltIntent" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/customprebuiltmodels", operationId: "Model_ListCustomPrebuiltModels" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/entities", operationId: "Model_ListEntities" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/entities", operationId: "Model_AddEntity" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/entities/{entityId}", operationId: "Model_DeleteEntity" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/entities/{entityId}", operationId: "Model_GetEntity" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/entities/{entityId}", operationId: "Model_UpdateEntity" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/entities/{entityId}/suggest", operationId: "Model_GetEntitySuggestions" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/example", operationId: "Examples_Add" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/examples", operationId: "Examples_List" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/examples", operationId: "Examples_Batch" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/examples/{exampleId}", operationId: "Examples_Delete" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/export", operationId: "Versions_Export" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/features", operationId: "Features_List" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities", operationId: "Model_ListHierarchicalEntities" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities", operationId: "Model_AddHierarchicalEntity" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}", operationId: "Model_DeleteHierarchicalEntity" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}", operationId: "Model_GetHierarchicalEntity" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}", operationId: "Model_UpdateHierarchicalEntity" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children", operationId: "Model_AddHierarchicalEntityChild" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}", operationId: "Model_DeleteHierarchicalEntityChild" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}", operationId: "Model_GetHierarchicalEntityChild" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}", operationId: "Model_UpdateHierarchicalEntityChild" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/intents", operationId: "Model_ListIntents" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/intents", operationId: "Model_AddIntent" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/intents/{intentId}", operationId: "Model_DeleteIntent" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/intents/{intentId}", operationId: "Model_GetIntent" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/intents/{intentId}", operationId: "Model_UpdateIntent" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/intents/{intentId}/suggest", operationId: "Model_GetIntentSuggestions" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/listprebuilts", operationId: "Model_ListPrebuiltEntities" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/models", operationId: "Model_ListModels" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/patterns", operationId: "Features_GetApplicationVersionPatternFeatures" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/patterns", operationId: "Features_CreatePatternFeature" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/patterns/{patternId}", operationId: "Features_DeletePatternFeature" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/patterns/{patternId}", operationId: "Features_GetPatternFeatureInfo" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/patterns/{patternId}", operationId: "Features_UpdatePatternFeature" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/phraselists", operationId: "Features_ListPhraseLists" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/phraselists", operationId: "Features_AddPhraseList" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}", operationId: "Features_DeletePhraseList" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}", operationId: "Features_GetPhraseList" },
  { method: "PUT", path: "/apps/{appId}/versions/{versionId}/phraselists/{phraselistId}", operationId: "Features_UpdatePhraseList" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/prebuilts", operationId: "Model_ListPrebuilts" },
  { method: "POST", path: "/apps/{appId}/versions/{versionId}/prebuilts", operationId: "Model_AddPrebuilt" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/prebuilts/{prebuiltId}", operationId: "Model_DeletePrebuilt" },
  { method: "GET", path: "/apps/{appId}/versions/{versionId}/prebuilts/{prebuiltId}", operationId: "Model_GetPrebuilt" },
  { method: "DELETE", path: "/apps/{appId}/versions/{versionId}/suggest", operationId: "Versions_DeleteUnlabelledUtterance" },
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
const RETRYABLE = [429, 502, 503, 504];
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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%2e") || raw.includes("%2E")) {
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

/**
 * Typed client for the LUIS Programmatic API v2.0.
 *
 * Every operation is reachable through {@link LuisClient.call} by its
 * `operationId`; the `SDK_ENDPOINTS` manifest lists all of them.
 *
 * @example
 * const client = new LuisClient({ apiKey: process.env.LUIS_KEY });
 * const apps = await client.call("Apps_List", { query: { take: 10 } });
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
  async call<T = Json>(operationId: string, params: OpParams = {}, options: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params, options);
  }

  private async request<T>(method: string, path: string, params: OpParams, options: RequestOptions): Promise<T> {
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

        const response = await this.fetchFn(url.toString(), { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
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

  appsList(page: PageParams = {}, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_List", { query: pageQuery(page) }, options);
  }

  appsListCortanaEndpoints(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListCortanaEndpoints", {}, options);
  }

  appsListSupportedCultures(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListSupportedCultures", {}, options);
  }

  appsListDomains(options?: RequestOptions): Promise<Json> {
    return this.call("Apps_ListDomains", {}, options);
  }

  appsDelete(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Delete", { path: { appId: p.appId } }, options);
  }

  appsGet(p: AppParams, options?: RequestOptions): Promise<Json> {
    return this.call("Apps_Get", { path: { appId: p.appId } }, options);
  }

  appsDownloadQueryLogs(p: AppParams, options?: RequestOptions): Promise<string> {
    return this.call<string>("Apps_DownloadQueryLogs", { path: { appId: p.appId } }, options);
  }

  versionsUpdate(p: VersionParams, body: Json, options?: RequestOptions): Promise<Json> {
    return this.call("Versions_Update", { path: versionPath(p), body }, options);
  }

  modelDeleteSubList(p: ClosedListParams & { subListId: number }, options?: RequestOptions): Promise<Json> {
    return this.call("Model_DeleteSubList", { path: { ...closedListPath(p), subListId: p.subListId } }, options);
  }

  trainTrainVersion(p: VersionParams, options?: RequestOptions): Promise<Json> {
    return this.call("Train_TrainVersion", { path: versionPath(p) }, options);
  }
}

/** Convenience factory mirroring `new LuisClient(options)`. */
export function createClient(options: ClientOptions = {}): LuisClient {
  return new LuisClient(options);
}
