/**
 * Zero-dependency TypeScript SDK for the Azure Customer Insights management
 * API (`2017-04-26`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROVIDER = "/providers/Microsoft.CustomerInsights";
const HUB = `${RESOURCE_GROUPS}${PROVIDER}/hubs/{hubName}`;

type OperationEntry = readonly [method: string, path: string, operationId: string, hasBody: boolean];

const NO_BODY = false;
const WITH_BODY = true;

const OPERATIONS: readonly OperationEntry[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List", NO_BODY],

  ["GET", `${SUBSCRIPTIONS}${PROVIDER}/hubs`, "Hubs_List", NO_BODY],
  ["GET", `${RESOURCE_GROUPS}${PROVIDER}/hubs`, "Hubs_ListByResourceGroup", NO_BODY],
  ["DELETE", HUB, "Hubs_Delete", NO_BODY],
  ["GET", HUB, "Hubs_Get", NO_BODY],
  ["PATCH", HUB, "Hubs_Update", WITH_BODY],
  ["PUT", HUB, "Hubs_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/authorizationPolicies`, "AuthorizationPolicies_ListByHub", NO_BODY],
  ["GET", `${HUB}/authorizationPolicies/{authorizationPolicyName}`, "AuthorizationPolicies_Get", NO_BODY],
  ["PUT", `${HUB}/authorizationPolicies/{authorizationPolicyName}`, "AuthorizationPolicies_CreateOrUpdate", WITH_BODY],
  [
    "POST",
    `${HUB}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`,
    "AuthorizationPolicies_RegeneratePrimaryKey",
    NO_BODY,
  ],
  [
    "POST",
    `${HUB}/authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`,
    "AuthorizationPolicies_RegenerateSecondaryKey",
    NO_BODY,
  ],

  ["GET", `${HUB}/connectors`, "Connectors_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/connectors/{connectorName}`, "Connectors_Delete", NO_BODY],
  ["GET", `${HUB}/connectors/{connectorName}`, "Connectors_Get", NO_BODY],
  ["PUT", `${HUB}/connectors/{connectorName}`, "Connectors_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/connectors/{connectorName}/mappings`, "ConnectorMappings_ListByConnector", NO_BODY],
  ["DELETE", `${HUB}/connectors/{connectorName}/mappings/{mappingName}`, "ConnectorMappings_Delete", NO_BODY],
  ["GET", `${HUB}/connectors/{connectorName}/mappings/{mappingName}`, "ConnectorMappings_Get", NO_BODY],
  [
    "PUT",
    `${HUB}/connectors/{connectorName}/mappings/{mappingName}`,
    "ConnectorMappings_CreateOrUpdate",
    WITH_BODY,
  ],

  ["POST", `${HUB}/images/getDataImageUploadUrl`, "Images_GetUploadUrlForData", WITH_BODY],
  ["POST", `${HUB}/images/getEntityTypeImageUploadUrl`, "Images_GetUploadUrlForEntityType", WITH_BODY],

  ["GET", `${HUB}/interactions`, "Interactions_ListByHub", NO_BODY],
  ["GET", `${HUB}/interactions/{interactionName}`, "Interactions_Get", NO_BODY],
  ["PUT", `${HUB}/interactions/{interactionName}`, "Interactions_CreateOrUpdate", WITH_BODY],
  [
    "POST",
    `${HUB}/interactions/{interactionName}/suggestRelationshipLinks`,
    "Interactions_SuggestRelationshipLinks",
    NO_BODY,
  ],

  ["GET", `${HUB}/kpi`, "Kpi_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/kpi/{kpiName}`, "Kpi_Delete", NO_BODY],
  ["GET", `${HUB}/kpi/{kpiName}`, "Kpi_Get", NO_BODY],
  ["PUT", `${HUB}/kpi/{kpiName}`, "Kpi_CreateOrUpdate", WITH_BODY],
  ["POST", `${HUB}/kpi/{kpiName}/reprocess`, "Kpi_Reprocess", NO_BODY],

  ["GET", `${HUB}/links`, "Links_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/links/{linkName}`, "Links_Delete", NO_BODY],
  ["GET", `${HUB}/links/{linkName}`, "Links_Get", NO_BODY],
  ["PUT", `${HUB}/links/{linkName}`, "Links_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/predictions`, "Predictions_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/predictions/{predictionName}`, "Predictions_Delete", NO_BODY],
  ["GET", `${HUB}/predictions/{predictionName}`, "Predictions_Get", NO_BODY],
  ["PUT", `${HUB}/predictions/{predictionName}`, "Predictions_CreateOrUpdate", WITH_BODY],
  ["POST", `${HUB}/predictions/{predictionName}/getModelStatus`, "Predictions_GetModelStatus", NO_BODY],
  ["POST", `${HUB}/predictions/{predictionName}/getTrainingResults`, "Predictions_GetTrainingResults", NO_BODY],
  ["POST", `${HUB}/predictions/{predictionName}/modelStatus`, "Predictions_ModelStatus", WITH_BODY],

  ["GET", `${HUB}/profiles`, "Profiles_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/profiles/{profileName}`, "Profiles_Delete", NO_BODY],
  ["GET", `${HUB}/profiles/{profileName}`, "Profiles_Get", NO_BODY],
  ["PUT", `${HUB}/profiles/{profileName}`, "Profiles_CreateOrUpdate", WITH_BODY],
  ["POST", `${HUB}/profiles/{profileName}/getEnrichingKpis`, "Profiles_GetEnrichingKpis", NO_BODY],

  ["GET", `${HUB}/relationshipLinks`, "RelationshipLinks_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_Delete", NO_BODY],
  ["GET", `${HUB}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_Get", NO_BODY],
  ["PUT", `${HUB}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/relationships`, "Relationships_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/relationships/{relationshipName}`, "Relationships_Delete", NO_BODY],
  ["GET", `${HUB}/relationships/{relationshipName}`, "Relationships_Get", NO_BODY],
  ["PUT", `${HUB}/relationships/{relationshipName}`, "Relationships_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/roleAssignments`, "RoleAssignments_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/roleAssignments/{assignmentName}`, "RoleAssignments_Delete", NO_BODY],
  ["GET", `${HUB}/roleAssignments/{assignmentName}`, "RoleAssignments_Get", NO_BODY],
  ["PUT", `${HUB}/roleAssignments/{assignmentName}`, "RoleAssignments_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/roles`, "Roles_ListByHub", NO_BODY],

  ["GET", `${HUB}/views`, "Views_ListByHub", NO_BODY],
  ["DELETE", `${HUB}/views/{viewName}`, "Views_Delete", NO_BODY],
  ["GET", `${HUB}/views/{viewName}`, "Views_Get", NO_BODY],
  ["PUT", `${HUB}/views/{viewName}`, "Views_CreateOrUpdate", WITH_BODY],

  ["GET", `${HUB}/widgetTypes`, "WidgetTypes_ListByHub", NO_BODY],
  ["GET", `${HUB}/widgetTypes/{widgetTypeName}`, "WidgetTypes_Get", NO_BODY],
];

/** Identifier of one OpenAPI operation of this API. */
export type OperationId = (typeof OPERATIONS)[number][2];

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the (METHOD, path) pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Billing information of a Customer Insights hub. */
export interface HubBillingInfoFormat {
  readonly maxUnits?: number;
  readonly minUnits?: number;
  readonly skuName?: string;
}

/** Properties of a Customer Insights hub. */
export interface HubPropertiesFormat {
  readonly apiEndpoint?: string;
  readonly hubBillingInfo?: HubBillingInfoFormat;
  readonly provisioningState?: string;
  readonly tenantFeatures?: number;
  readonly webEndpoint?: string;
}

/** A Customer Insights hub resource. */
export interface Hub {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: HubPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A named REST API operation advertised by the provider. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation of the Customer Insights resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Paged list of provider operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-04-26`). */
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

/** Per-call options accepted by {@link OrchidClient.request}. */
export interface RequestParams {
  /** Values for the `{placeholders}` of the operation path. */
  pathParams?: Record<string, string>;
  /** Query-string parameters, merged over the default `api-version`. */
  query?: Record<string, QueryValue>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
  /** Caller abort signal forwarded to the underlying fetch. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-26";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | undefined, label: string): string {
  if (value === undefined || value.length === 0) {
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

function findOperation(operationId: string): OperationEntry {
  const entry = OPERATIONS.find((candidate) => candidate[2] === operationId);
  if (!entry) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return entry;
}

/**
 * Typed client for the Azure Customer Insights management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const hub = await client.request<Hub>("Hubs_Get", {
 *   pathParams: { subscriptionId, resourceGroupName, hubName },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** Resolve the path template of an operation, substituting and encoding path parameters. */
  resolvePath(operationId: string, pathParams: Record<string, string> = {}): string {
    const [, template] = findOperation(operationId);
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeSegment(pathParams[name], name));
  }

  /** Execute one OpenAPI operation by its `operationId`. */
  async request<T = unknown>(operationId: string, params: RequestParams = {}): Promise<T> {
    const [method, , , hasBody] = findOperation(operationId);
    const path = this.resolvePath(operationId, params.pathParams);
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...params.query };
    const body = hasBody ? (params.body ?? {}) : undefined;
    return this.send<T>(method, path, query, body, params.signal);
  }

  private async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        signal?.removeEventListener("abort", forwardAbort);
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
