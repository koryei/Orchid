/**
 * Zero-dependency TypeScript SDK for the Red Hat Catalog Inventory API
 * (`apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi`).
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
  { method: "POST", path: "/graphql", operationId: "postGraphQL" },
  { method: "GET", path: "/openapi.json", operationId: "getDocumentation" },
  { method: "GET", path: "/service_credential_types", operationId: "listServiceCredentialTypes" },
  { method: "GET", path: "/service_credential_types/{id}", operationId: "showServiceCredentialType" },
  { method: "GET", path: "/service_credentials", operationId: "listServiceCredentials" },
  { method: "GET", path: "/service_credentials/{id}", operationId: "showServiceCredential" },
  { method: "GET", path: "/service_instances", operationId: "listServiceInstances" },
  { method: "GET", path: "/service_instances/{id}", operationId: "showServiceInstance" },
  { method: "GET", path: "/service_inventories", operationId: "listServiceInventories" },
  { method: "GET", path: "/service_inventories/{id}", operationId: "showServiceInventory" },
  { method: "POST", path: "/service_inventories/{id}/tag", operationId: "tagServiceInventory" },
  { method: "GET", path: "/service_inventories/{id}/tags", operationId: "listServiceInventoryTags" },
  { method: "POST", path: "/service_inventories/{id}/untag", operationId: "untagServiceInventory" },
  { method: "GET", path: "/service_offering_nodes", operationId: "listServiceOfferingNodes" },
  { method: "GET", path: "/service_offering_nodes/{id}", operationId: "showServiceOfferingNode" },
  { method: "GET", path: "/service_offerings", operationId: "listServiceOfferings" },
  { method: "GET", path: "/service_offerings/{id}", operationId: "showServiceOffering" },
  {
    method: "POST",
    path: "/service_offerings/{id}/applied_inventories_tags",
    operationId: "appliedInventoriesTagsForServiceOffering",
  },
  { method: "POST", path: "/service_offerings/{id}/order", operationId: "orderServiceOffering" },
  {
    method: "GET",
    path: "/service_offerings/{id}/service_instances",
    operationId: "listServiceOfferingServiceInstances",
  },
  {
    method: "GET",
    path: "/service_offerings/{id}/service_offering_nodes",
    operationId: "listServiceOfferingServiceOfferingNodes",
  },
  {
    method: "GET",
    path: "/service_offerings/{id}/service_plans",
    operationId: "listServiceOfferingServicePlans",
  },
  { method: "GET", path: "/service_plans", operationId: "listServicePlans" },
  { method: "GET", path: "/service_plans/{id}", operationId: "showServicePlan" },
  { method: "GET", path: "/sources", operationId: "listSources" },
  { method: "GET", path: "/sources/{id}", operationId: "showSource" },
  { method: "PATCH", path: "/sources/{id}/incremental_refresh", operationId: "incrementalRefreshSource" },
  { method: "PATCH", path: "/sources/{id}/refresh", operationId: "refreshSource" },
  { method: "GET", path: "/sources/{id}/service_instances", operationId: "listSourceServiceInstances" },
  { method: "GET", path: "/sources/{id}/service_inventories", operationId: "listSourceServiceInventories" },
  { method: "GET", path: "/sources/{id}/service_offering_nodes", operationId: "listSourceServiceOfferingNodes" },
  { method: "GET", path: "/sources/{id}/service_offerings", operationId: "listSourceServiceOfferings" },
  { method: "GET", path: "/sources/{id}/service_plans", operationId: "listSourceServicePlans" },
  { method: "GET", path: "/sources/{id}/tasks", operationId: "listSourceTasks" },
  { method: "GET", path: "/tags", operationId: "listTags" },
  { method: "GET", path: "/tasks", operationId: "listTasks" },
  { method: "GET", path: "/tasks/{id}", operationId: "showTask" },
  { method: "PATCH", path: "/tasks/{id}", operationId: "updateTask" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Deep-object query value (OpenAPI `deepObject` style). */
export type DeepObject = Record<string, string | number | boolean>;

/** Discriminated generic JSON value produced by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * Parsed JSON object payload.
 *
 * The OpenAPI document types most bodies and responses as bare `object`, so
 * member values stay `unknown` until the caller validates them.
 */
export type JsonObject = Record<string, unknown>;

/** Pagination links of a collection response. */
export interface CollectionLinks {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly prev?: string;
}

/** Pagination metadata of a collection response. */
export interface CollectionMetadata {
  readonly count?: number;
  readonly limit?: number;
  readonly offset?: number;
}

/** Generic collection envelope returned by list endpoints. */
export interface Collection<T> {
  readonly data?: readonly T[];
  readonly links?: CollectionLinks;
  readonly meta?: CollectionMetadata;
}

/** Tag applied to an inventory object. */
export interface Tag {
  readonly tag?: string;
}

/** Error envelope returned for missing resources. */
export interface ErrorNotFound {
  readonly errors?: readonly { readonly detail?: string; readonly status?: string }[];
}

/** GraphQL query request body. */
export interface GraphQLRequest {
  readonly query: string;
  readonly operationName?: string;
  readonly variables?: JsonObject | null;
}

/** GraphQL query response body. */
export interface GraphQLResponse {
  readonly data?: JsonObject;
  readonly errors?: readonly JsonObject[];
}

/** Parameters for computing applied inventory tags. */
export interface AppliedInventoriesParametersServicePlan {
  readonly service_parameters?: JsonObject;
}

/** Parameters used to order a service offering. */
export interface OrderParametersServiceOffering {
  readonly provider_control_parameters?: JsonObject;
  readonly service_parameters?: JsonObject;
  readonly service_plan_id?: string;
}

/** Task resource. */
export interface Task {
  readonly id?: string;
  readonly name?: string;
  readonly message?: string;
  readonly state?: "pending" | "queued" | "running" | "timedout" | "completed";
  readonly status?: "ok" | "warn" | "unchanged" | "error";
  readonly type?: string;
  readonly owner?: string;
  readonly input?: JsonObject;
  readonly output?: JsonObject;
  readonly source_id?: string;
  readonly completed_at?: string;
  readonly target_source_ref?: string;
  readonly target_type?: string;
}

/** Filter/sort/pagination parameters shared by every list endpoint. */
export interface ListParams {
  /** The numbers of items to return per page (1-1000, default 100). */
  limit?: number;
  /** The number of items to skip before starting to collect the result set. */
  offset?: number;
  /** Filter for querying collections (deepObject). */
  filter?: DeepObject;
  /** Attributes and direction to sort the result set by (deepObject). */
  sortBy?: DeepObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://cloud.redhat.com/api/catalog-inventory/v1.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RESOURCE_ID = /^\d+$/;
const TASK_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeResourceId(id: string): string {
  if (!RESOURCE_ID.test(id)) {
    throw new Error(`Invalid resource id: ${id}`);
  }
  return id;
}

function encodeTaskId(id: string): string {
  if (!TASK_ID.test(id)) {
    throw new Error(`Invalid task UUID: ${id}`);
  }
  return id;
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

function encodeDeepObject(name: string, value: DeepObject | undefined): [string, string][] {
  const pairs: [string, string][] = [];
  if (!value) {
    return pairs;
  }
  for (const [key, raw] of Object.entries(value)) {
    if (raw === undefined || raw === null || raw === "") {
      continue;
    }
    pairs.push([`${name}[${key}]`, String(raw)]);
  }
  return pairs;
}

/**
 * Typed client for the Red Hat Catalog Inventory API.
 *
 * @example
 * const client = new OrchidClient();
 * const sources = await client.listSources({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>, deep?: [string, string][]): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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
    for (const [key, value] of deep ?? []) {
      url.searchParams.append(key, value);
    }
    return url;
  }

  /** `POST /graphql` — perform a GraphQL query. */
  async postGraphQL(body: GraphQLRequest, options: RequestOptions = {}): Promise<GraphQLResponse> {
    return this.request<GraphQLResponse>("POST", "/graphql", {}, options, body);
  }

  /** `GET /openapi.json` — return this API document in JSON format. */
  async getDocumentation(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/openapi.json", {}, options);
  }

  /** `GET /service_credential_types` — list ServiceCredentialTypes. */
  async listServiceCredentialTypes(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_credential_types",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_credential_types/{id}` — show an existing ServiceCredentialType. */
  async showServiceCredentialType(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_credential_types/${encodeResourceId(id)}`, {}, options);
  }

  /** `GET /service_credentials` — list ServiceCredentials. */
  async listServiceCredentials(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_credentials",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_credentials/{id}` — show an existing ServiceCredential. */
  async showServiceCredential(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_credentials/${encodeResourceId(id)}`, {}, options);
  }

  /** `GET /service_instances` — list ServiceInstances. */
  async listServiceInstances(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_instances",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_instances/{id}` — show an existing ServiceInstance. */
  async showServiceInstance(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_instances/${encodeResourceId(id)}`, {}, options);
  }

  /** `GET /service_inventories` — list ServiceInventories. */
  async listServiceInventories(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_inventories",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_inventories/{id}` — show an existing ServiceInventory. */
  async showServiceInventory(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_inventories/${encodeResourceId(id)}`, {}, options);
  }

  /** `POST /service_inventories/{id}/tag` — tag a ServiceInventory. */
  async tagServiceInventory(id: string, tags: readonly Tag[], options: RequestOptions = {}): Promise<readonly Tag[]> {
    return this.request<readonly Tag[]>(
      "POST",
      `/service_inventories/${encodeResourceId(id)}/tag`,
      {},
      options,
      tags
    );
  }

  /** `GET /service_inventories/{id}/tags` — list Tags for a ServiceInventory. */
  async listServiceInventoryTags(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<Tag>> {
    return this.request<Collection<Tag>>(
      "GET",
      `/service_inventories/${encodeResourceId(id)}/tags`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `POST /service_inventories/{id}/untag` — untag a ServiceInventory. */
  async untagServiceInventory(id: string, tags: readonly Tag[], options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `/service_inventories/${encodeResourceId(id)}/untag`, {}, options, tags);
  }

  /** `GET /service_offering_nodes` — list ServiceOfferingNodes. */
  async listServiceOfferingNodes(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_offering_nodes",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_offering_nodes/{id}` — show an existing ServiceOfferingNode. */
  async showServiceOfferingNode(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_offering_nodes/${encodeResourceId(id)}`, {}, options);
  }

  /** `GET /service_offerings` — list ServiceOfferings. */
  async listServiceOfferings(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_offerings",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_offerings/{id}` — show an existing ServiceOffering. */
  async showServiceOffering(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_offerings/${encodeResourceId(id)}`, {}, options);
  }

  /** `POST /service_offerings/{id}/applied_inventories_tags` — compute inventories tags. */
  async appliedInventoriesTagsForServiceOffering(
    id: string,
    body: AppliedInventoriesParametersServicePlan,
    options: RequestOptions = {}
  ): Promise<readonly Tag[]> {
    return this.request<readonly Tag[]>(
      "POST",
      `/service_offerings/${encodeResourceId(id)}/applied_inventories_tags`,
      {},
      options,
      body
    );
  }

  /** `POST /service_offerings/{id}/order` — order an existing ServiceOffering. */
  async orderServiceOffering(
    id: string,
    body: OrderParametersServiceOffering,
    options: RequestOptions = {}
  ): Promise<{ readonly task_id?: string }> {
    return this.request<{ readonly task_id?: string }>(
      "POST",
      `/service_offerings/${encodeResourceId(id)}/order`,
      {},
      options,
      body
    );
  }

  /** `GET /service_offerings/{id}/service_instances` — list ServiceInstances for a ServiceOffering. */
  async listServiceOfferingServiceInstances(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/service_offerings/${encodeResourceId(id)}/service_instances`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_offerings/{id}/service_offering_nodes` — list ServiceOfferingNodes for a ServiceOffering. */
  async listServiceOfferingServiceOfferingNodes(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/service_offerings/${encodeResourceId(id)}/service_offering_nodes`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_offerings/{id}/service_plans` — list ServicePlans for a ServiceOffering. */
  async listServiceOfferingServicePlans(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/service_offerings/${encodeResourceId(id)}/service_plans`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_plans` — list ServicePlans. */
  async listServicePlans(params: ListParams = {}, options: RequestOptions = {}): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      "/service_plans",
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /service_plans/{id}` — show an existing ServicePlan. */
  async showServicePlan(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/service_plans/${encodeResourceId(id)}`, {}, options);
  }

  /** `GET /sources` — list Sources. */
  async listSources(params: ListParams = {}, options: RequestOptions = {}): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>("GET", "/sources", {}, options, undefined, this.listQuery(params));
  }

  /** `GET /sources/{id}` — show an existing Source. */
  async showSource(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/sources/${encodeResourceId(id)}`, {}, options);
  }

  /** `PATCH /sources/{id}/incremental_refresh` — incremental refresh of a Source. */
  async incrementalRefreshSource(id: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", `/sources/${encodeResourceId(id)}/incremental_refresh`, {}, options);
  }

  /** `PATCH /sources/{id}/refresh` — refresh a Source. */
  async refreshSource(id: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", `/sources/${encodeResourceId(id)}/refresh`, {}, options);
  }

  /** `GET /sources/{id}/service_instances` — list ServiceInstances for a Source. */
  async listSourceServiceInstances(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/sources/${encodeResourceId(id)}/service_instances`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /sources/{id}/service_inventories` — list ServiceInventories for a Source. */
  async listSourceServiceInventories(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/sources/${encodeResourceId(id)}/service_inventories`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /sources/{id}/service_offering_nodes` — list ServiceOfferingNodes for a Source. */
  async listSourceServiceOfferingNodes(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/sources/${encodeResourceId(id)}/service_offering_nodes`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /sources/{id}/service_offerings` — list ServiceOfferings for a Source. */
  async listSourceServiceOfferings(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/sources/${encodeResourceId(id)}/service_offerings`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /sources/{id}/service_plans` — list ServicePlans for a Source. */
  async listSourceServicePlans(
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Collection<JsonObject>> {
    return this.request<Collection<JsonObject>>(
      "GET",
      `/sources/${encodeResourceId(id)}/service_plans`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /sources/{id}/tasks` — list Tasks for a Source. */
  async listSourceTasks(id: string, params: ListParams = {}, options: RequestOptions = {}): Promise<Collection<Task>> {
    return this.request<Collection<Task>>(
      "GET",
      `/sources/${encodeResourceId(id)}/tasks`,
      {},
      options,
      undefined,
      this.listQuery(params)
    );
  }

  /** `GET /tags` — list Tags. */
  async listTags(params: ListParams = {}, options: RequestOptions = {}): Promise<Collection<Tag>> {
    return this.request<Collection<Tag>>("GET", "/tags", {}, options, undefined, this.listQuery(params));
  }

  /** `GET /tasks` — list Tasks. */
  async listTasks(params: ListParams = {}, options: RequestOptions = {}): Promise<Collection<Task>> {
    return this.request<Collection<Task>>("GET", "/tasks", {}, options, undefined, this.listQuery(params));
  }

  /** `GET /tasks/{id}` — show an existing Task. */
  async showTask(id: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", `/tasks/${encodeTaskId(id)}`, {}, options);
  }

  /** `PATCH /tasks/{id}` — update an existing Task. */
  async updateTask(id: string, body: Task, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PATCH", `/tasks/${encodeTaskId(id)}`, {}, options, body);
  }

  private listQuery(params: ListParams): [string, string][] {
    const query: Record<string, QueryValue> = { limit: params.limit, offset: params.offset };
    const deep: [string, string][] = [
      ...encodeDeepObject("filter", params.filter),
      ...encodeDeepObject("sort_by", params.sortBy),
    ];
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        deep.unshift([key, String(value)]);
      }
    }
    return deep;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    deep?: [string, string][]
  ): Promise<T> {
    const url = this.buildUrl(path, query, deep);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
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
