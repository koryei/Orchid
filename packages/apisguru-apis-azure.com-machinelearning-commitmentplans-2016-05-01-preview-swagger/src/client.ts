/**
 * Zero-dependency TypeScript SDK for the Azure ML Commitment Plans Management API
 * (`apisguru-apis-azure.com-machinelearning-commitmentplans-2016-05-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/providers/Microsoft.MachineLearning";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning";
const PLAN =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans/{commitmentPlanName}";
const ASSOCIATION = `${PLAN}/commitmentAssociations/{commitmentAssociationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${PROVIDER}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUBSCRIPTION}/commitmentPlans`, operationId: "CommitmentPlans_List" },
  { method: "GET", path: `${SUBSCRIPTION}/skus`, operationId: "Skus_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans",
    operationId: "CommitmentPlans_ListInResourceGroup",
  },
  { method: "DELETE", path: PLAN, operationId: "CommitmentPlans_Remove" },
  { method: "GET", path: PLAN, operationId: "CommitmentPlans_Get" },
  { method: "PATCH", path: PLAN, operationId: "CommitmentPlans_Patch" },
  { method: "PUT", path: PLAN, operationId: "CommitmentPlans_CreateOrUpdate" },
  {
    method: "GET",
    path: `${PLAN}/commitmentAssociations`,
    operationId: "CommitmentAssociations_List",
  },
  { method: "GET", path: ASSOCIATION, operationId: "CommitmentAssociations_Get" },
  { method: "POST", path: `${ASSOCIATION}/move`, operationId: "CommitmentAssociations_Move" },
  { method: "GET", path: `${PLAN}/usageHistory`, operationId: "UsageHistory_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Resource tags. */
export type Tags = Record<string, string>;

/** Common properties of an ARM resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Tags;
  readonly type?: string;
}

/** The SKU of a resource. */
export interface ResourceSku {
  readonly capacity?: number;
  readonly name?: string;
  readonly tier?: string;
}

/** Represents the quantity a commitment plan provides of a metered resource. */
export interface PlanQuantity {
  readonly allowance?: number;
  readonly amount?: number;
  readonly includedQuantityMeter?: string;
  readonly overageMeter?: string;
}

/** Properties of an Azure ML commitment plan. */
export interface CommitmentPlanProperties {
  readonly chargeForOverage?: boolean;
  readonly chargeForPlan?: boolean;
  readonly creationDate?: string;
  readonly includedQuantities?: Record<string, PlanQuantity>;
  readonly maxAssociationLimit?: number;
  readonly maxCapacityLimit?: number;
  readonly minCapacityLimit?: number;
  readonly planMeter?: string;
  readonly refillFrequencyInDays?: number;
  readonly suspendPlanOnOverage?: boolean;
}

/** An Azure ML commitment plan resource. */
export interface CommitmentPlan extends Resource {
  readonly etag?: string;
  readonly properties?: CommitmentPlanProperties;
  readonly sku?: ResourceSku;
}

/** A page of commitment plan resources. */
export interface CommitmentPlanListResult {
  readonly nextLink?: string;
  readonly value?: readonly CommitmentPlan[];
}

/** The properties of a commitment plan which may be updated via PATCH. */
export interface CommitmentPlanPatchPayload {
  readonly sku?: ResourceSku;
  readonly tags?: Tags;
}

/** Properties of an Azure ML commitment association. */
export interface CommitmentAssociationProperties {
  readonly associatedResourceId?: string;
  readonly commitmentPlanId?: string;
  readonly creationDate?: string;
}

/** The association between a commitment plan and some other resource. */
export interface CommitmentAssociation extends Resource {
  readonly etag?: string;
  readonly properties?: CommitmentAssociationProperties;
}

/** A page of commitment association resources. */
export interface CommitmentAssociationListResult {
  readonly nextLink?: string;
  readonly value?: readonly CommitmentAssociation[];
}

/** Specifies the destination commitment plan for a move operation. */
export interface MoveCommitmentAssociationRequest {
  readonly destinationPlanId?: string;
}

/** Represents historical information about usage of a commitment plan. */
export interface PlanUsageHistory {
  readonly planDeletionOverage?: Record<string, number>;
  readonly planMigrationOverage?: Record<string, number>;
  readonly planQuantitiesAfterUsage?: Record<string, number>;
  readonly planQuantitiesBeforeUsage?: Record<string, number>;
  readonly planUsageOverage?: Record<string, number>;
  readonly usage?: Record<string, number>;
  readonly usageDate?: string;
}

/** A page of usage history. */
export interface PlanUsageHistoryListResult {
  readonly nextLink?: string;
  readonly value?: readonly PlanUsageHistory[];
}

/** The API operation info. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An API operation. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
}

/** The list of REST API operations. */
export interface OperationEntityListResult {
  readonly value?: readonly OperationEntity[];
}

/** Describes the SKU capabilities object. */
export interface SkuCapability {
  readonly name?: string;
  readonly value?: string;
}

/** Describes scaling information of a SKU. */
export interface SkuCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: "Automatic" | "Manual" | "None";
}

/** Describes metadata for SKU cost info. */
export interface SkuCost {
  readonly extendedUnit?: string;
  readonly meterID?: string;
  readonly quantity?: number;
}

/** Describes restrictions which would prevent a SKU from being used. */
export interface SkuRestrictions {
  readonly reasonCode?: "QuotaId" | "NotAvailableForSubscription";
  readonly type?: "location" | "zone";
  readonly values?: readonly string[];
}

/** Details of a commitment plan SKU. */
export interface CatalogSku {
  readonly capabilities?: readonly SkuCapability[];
  readonly capacity?: SkuCapacity;
  readonly costs?: readonly SkuCost[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly SkuRestrictions[];
  readonly tier?: string;
}

/** The list of commitment plan SKUs. */
export interface SkuListResult {
  readonly value?: readonly CatalogSku[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
  readonly skipToken?: string;
}

/** Parameters identifying one commitment plan. */
export interface CommitmentPlanParams {
  readonly resourceGroupName: string;
  readonly commitmentPlanName: string;
}

/** Parameters identifying one commitment association. */
export interface CommitmentAssociationParams extends CommitmentPlanParams {
  readonly commitmentAssociationName: string;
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
const DEFAULT_API_VERSION = "2016-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure ML Commitment Plans Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const plans = await client.listCommitmentPlans();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value =
        key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.MachineLearning/operations` — list RP operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>("GET", `${PROVIDER}/operations`, {}, undefined, options);
  }

  /** `GET .../subscriptions/{subscriptionId}/.../commitmentPlans` — plans in a subscription. */
  async listCommitmentPlans(options: RequestOptions = {}): Promise<CommitmentPlanListResult> {
    return this.request<CommitmentPlanListResult>("GET", `${SUBSCRIPTION}/commitmentPlans`, {}, undefined, options);
  }

  /** `GET .../subscriptions/{subscriptionId}/.../skus` — available commitment plan SKUs. */
  async listSkus(options: RequestOptions = {}): Promise<SkuListResult> {
    return this.request<SkuListResult>("GET", `${SUBSCRIPTION}/skus`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../commitmentPlans` — plans in a group. */
  async listCommitmentPlansInResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<CommitmentPlanListResult> {
    return this.request<CommitmentPlanListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/commitmentPlans",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../commitmentPlans/{commitmentPlanName}` — read one commitment plan. */
  async getCommitmentPlan(
    params: CommitmentPlanParams,
    options: RequestOptions = {}
  ): Promise<CommitmentPlan> {
    return this.request<CommitmentPlan>("GET", PLAN, { ...params }, undefined, options);
  }

  /** `PUT .../commitmentPlans/{commitmentPlanName}` — create or update a plan. */
  async createOrUpdateCommitmentPlan(
    params: CommitmentPlanParams,
    body: CommitmentPlan,
    options: RequestOptions = {}
  ): Promise<CommitmentPlan> {
    return this.request<CommitmentPlan>("PUT", PLAN, { ...params }, body, options);
  }

  /** `PATCH .../commitmentPlans/{commitmentPlanName}` — patch a plan's tags or SKU. */
  async patchCommitmentPlan(
    params: CommitmentPlanParams,
    body: CommitmentPlanPatchPayload,
    options: RequestOptions = {}
  ): Promise<CommitmentPlan> {
    return this.request<CommitmentPlan>("PATCH", PLAN, { ...params }, body, options);
  }

  /** `DELETE .../commitmentPlans/{commitmentPlanName}` — remove a commitment plan. */
  async removeCommitmentPlan(params: CommitmentPlanParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PLAN, { ...params }, undefined, options);
  }

  /** `GET .../commitmentPlans/{commitmentPlanName}/commitmentAssociations` — child associations. */
  async listCommitmentAssociations(
    params: CommitmentPlanParams,
    options: RequestOptions = {}
  ): Promise<CommitmentAssociationListResult> {
    return this.request<CommitmentAssociationListResult>(
      "GET",
      `${PLAN}/commitmentAssociations`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../commitmentAssociations/{commitmentAssociationName}` — read one association. */
  async getCommitmentAssociation(
    params: CommitmentAssociationParams,
    options: RequestOptions = {}
  ): Promise<CommitmentAssociation> {
    return this.request<CommitmentAssociation>("GET", ASSOCIATION, { ...params }, undefined, options);
  }

  /** `POST .../commitmentAssociations/{commitmentAssociationName}/move` — re-parent an association. */
  async moveCommitmentAssociation(
    params: CommitmentAssociationParams,
    body: MoveCommitmentAssociationRequest,
    options: RequestOptions = {}
  ): Promise<CommitmentAssociation> {
    return this.request<CommitmentAssociation>("POST", `${ASSOCIATION}/move`, { ...params }, body, options);
  }

  /** `GET .../commitmentPlans/{commitmentPlanName}/usageHistory` — plan usage history. */
  async listUsageHistory(
    params: CommitmentPlanParams,
    options: RequestOptions = {}
  ): Promise<PlanUsageHistoryListResult> {
    return this.request<PlanUsageHistoryListResult>(
      "GET",
      `${PLAN}/usageHistory`,
      { ...params },
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      $skipToken: options.skipToken,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
