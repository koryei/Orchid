/**
 * Zero-dependency TypeScript SDK for the Azure Customer Insights management API
 * (`apisguru-apis-azure.com-customer-insights-2017-01-01-swagger`).
 *
 * The HTTP transport primitives (retry/backoff, URL hardening, header
 * sanitisation, JSON parsing) and the whole OpenAPI type surface are shared
 * through `@factory/core`; this module keeps only the endpoint manifest, the
 * hostile-input guards and the typed operation wrappers.
 */
import {
  ApiError,
  backoffDelay,
  expandPath,
  isRetryableStatus,
  parseJsonOrText,
  resolveSameOrigin,
  sanitizeHeaderValue,
  sleep,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type Hub,
  type HubParams,
  type QueryValue,
  type RequestOptions,
} from "@factory/core";
import {
  assertSafeBaseUrl,
  assertSafeBody,
  assertSafeHeaders,
  assertSafePathParam,
  assertSafeQuery,
  assertSafeToken,
  createTokenRefresher,
  pathParamsOf,
  redactText,
  redactValue,
  type TokenRefresher,
} from "./guard";

export { ApiError } from "@factory/core";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Hub,
  HubParams,
  QueryValue,
  RequestOptions,
} from "@factory/core";
export { UnsafeInputError } from "./guard";

const HUB_NAME = "{hubName}";
const HUB_BASE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs`;

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the Customer Insights OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", "/providers/Microsoft.CustomerInsights/operations", "Operations_List"),
  ep("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs", "Hubs_List"),
  ep("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs", "Hubs_ListByResourceGroup"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}`, "Hubs_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}`, "Hubs_Get"),
  ep("PATCH", `${HUB_BASE}/${HUB_NAME}`, "Hubs_Update"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}`, "Hubs_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/authorizationPolicies`, "AuthorizationPolicies_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}`, "AuthorizationPolicies_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}`, "AuthorizationPolicies_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`, "AuthorizationPolicies_RegeneratePrimaryKey"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`, "AuthorizationPolicies_RegenerateSecondaryKey"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/connectors`, "Connectors_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, "Connectors_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, "Connectors_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, "Connectors_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings`, "ConnectorMappings_ListByConnector"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`, "ConnectorMappings_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`, "ConnectorMappings_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`, "ConnectorMappings_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/images/getDataImageUploadUrl`, "Images_GetUploadUrlForData"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/images/getEntityTypeImageUploadUrl`, "Images_GetUploadUrlForEntityType"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/interactions`, "Interactions_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}`, "Interactions_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}`, "Interactions_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}/suggestRelationshipLinks`, "Interactions_SuggestRelationshipLinks"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/kpi`, "Kpi_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, "Kpi_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, "Kpi_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, "Kpi_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}/reprocess`, "Kpi_Reprocess"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/links`, "Links_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/links/{linkName}`, "Links_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/links/{linkName}`, "Links_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/links/{linkName}`, "Links_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/profiles`, "Profiles_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, "Profiles_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, "Profiles_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, "Profiles_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}/getEnrichingKpis`, "Profiles_GetEnrichingKpis"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationshipLinks`, "RelationshipLinks_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationships`, "Relationships_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, "Relationships_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, "Relationships_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, "Relationships_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/roleAssignments`, "RoleAssignments_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, "RoleAssignments_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, "RoleAssignments_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, "RoleAssignments_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/roles`, "Roles_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/views`, "Views_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/views/{viewName}`, "Views_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/views/{viewName}`, "Views_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/views/{viewName}`, "Views_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/widgetTypes`, "WidgetTypes_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/widgetTypes/{widgetTypeName}`, "WidgetTypes_Get"),
];

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Resolves the method and path template of a known operation id. */
function endpointOf(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Expands a path template, rejecting traversal segments before encoding. */
function fillPath(template: string, params: object): string {
  const safe: Record<string, string> = {};
  for (const [name, value] of Object.entries(pathParamsOf(params))) {
    safe[name] = assertSafePathParam(name, value);
  }
  return expandPath(template, safe);
}

/**
 * Typed client for the Azure Customer Insights management API.
 *
 * Every operation is a one-line wrapper around {@link CustomerInsightsClient.op},
 * which expands the operation's path template from {@link SDK_ENDPOINTS} and
 * hands it to a hardened transport.
 *
 * @example
 * const client = new CustomerInsightsClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.listHubsByResourceGroup("my-rg", subscriptionId);
 */
export class CustomerInsightsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly options: ClientOptions & { getToken?: () => Promise<string> };
  private readonly fetchFn: FetchLike;
  private readonly tokenRefresher: TokenRefresher | null;

  constructor(options: ClientOptions & { getToken?: () => Promise<string> } = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-01-01";
    this.fetchFn = options.fetch ?? globalThis.fetch;
    assertSafeBaseUrl(this.baseUrl);
    assertSafeHeaders(options.headers);
    if (options.token !== undefined) {
      assertSafeToken(options.token);
    }
    this.tokenRefresher = options.getToken ? createTokenRefresher(options.getToken) : null;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeQuery(query);
    const url = new URL(resolveSameOrigin(assertSafeBaseUrl(this.baseUrl).toString(), path));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invalidates the cached bearer token so the next call refreshes it. */
  invalidateToken(): void {
    this.tokenRefresher?.invalidate();
  }

  /**
   * Executes one operation by its OpenAPI operation id.
   *
   * `params` fills the `{placeholders}` of the operation's path template and is
   * validated against traversal, encoded separators and control characters.
   */
  async op<T = Record<string, unknown>>(operationId: string, params: object = {}, options: SendOptions = {}): Promise<T> {
    const endpoint = endpointOf(operationId);
    return (await this.sendRaw(endpoint.method, fillPath(endpoint.path, params), options)) as T;
  }

  /** Executes one operation and discards the response body. */
  async opVoid(operationId: string, params: object = {}, options: SendOptions = {}): Promise<void> {
    await this.op(operationId, params, options);
  }

  /** `GET /providers/Microsoft.CustomerInsights/operations` - lists all available operations. */
  async listOperations(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Operations_List", {}, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs`. */
  async listHubs(subscriptionId: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Hubs_List", { subscriptionId }, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs`. */
  async listHubsByResourceGroup(resourceGroupName: string, subscriptionId: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Hubs_ListByResourceGroup", { resourceGroupName, subscriptionId }, { signal: options.signal });
  }

  async deleteHub(params: HubParams, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Hubs_Delete", params, { signal: options.signal });
  }

  async getHub(params: HubParams, options: RequestOptions = {}): Promise<Hub> {
    return this.op<Hub>("Hubs_Get", params, { signal: options.signal });
  }

  async updateHub(params: HubParams, body: Hub, options: RequestOptions = {}): Promise<Hub> {
    return this.op<Hub>("Hubs_Update", params, { body, signal: options.signal });
  }

  async createOrUpdateHub(params: HubParams, body: Hub, options: RequestOptions = {}): Promise<Hub> {
    return this.op<Hub>("Hubs_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listAuthorizationPolicies(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("AuthorizationPolicies_ListByHub", params, { signal: options.signal });
  }

  async getAuthorizationPolicy(params: HubParams & { authorizationPolicyName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("AuthorizationPolicies_Get", params, { signal: options.signal });
  }

  async createOrUpdateAuthorizationPolicy(params: HubParams & { authorizationPolicyName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("AuthorizationPolicies_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async regeneratePrimaryKey(params: HubParams & { authorizationPolicyName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("AuthorizationPolicies_RegeneratePrimaryKey", params, { signal: options.signal });
  }

  async regenerateSecondaryKey(params: HubParams & { authorizationPolicyName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("AuthorizationPolicies_RegenerateSecondaryKey", params, { signal: options.signal });
  }

  async listConnectors(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Connectors_ListByHub", params, { signal: options.signal });
  }

  async deleteConnector(params: HubParams & { connectorName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Connectors_Delete", params, { signal: options.signal });
  }

  async getConnector(params: HubParams & { connectorName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Connectors_Get", params, { signal: options.signal });
  }

  async createOrUpdateConnector(params: HubParams & { connectorName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Connectors_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listConnectorMappings(params: HubParams & { connectorName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("ConnectorMappings_ListByConnector", params, { signal: options.signal });
  }

  async deleteConnectorMapping(params: HubParams & { connectorName: string; mappingName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("ConnectorMappings_Delete", params, { signal: options.signal });
  }

  async getConnectorMapping(params: HubParams & { connectorName: string; mappingName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("ConnectorMappings_Get", params, { signal: options.signal });
  }

  async createOrUpdateConnectorMapping(params: HubParams & { connectorName: string; mappingName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("ConnectorMappings_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async getUploadUrlForData(params: HubParams, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Images_GetUploadUrlForData", params, { body, signal: options.signal });
  }

  async getUploadUrlForEntityType(params: HubParams, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Images_GetUploadUrlForEntityType", params, { body, signal: options.signal });
  }

  async listInteractions(params: HubParams, query: { localeCode?: string } = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Interactions_ListByHub", params, { query: { "locale-code": query.localeCode }, signal: options.signal });
  }

  async getInteraction(params: HubParams & { interactionName: string }, query: { localeCode?: string } = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Interactions_Get", params, { query: { "locale-code": query.localeCode }, signal: options.signal });
  }

  async createOrUpdateInteraction(params: HubParams & { interactionName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Interactions_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async suggestRelationshipLinks(params: HubParams & { interactionName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Interactions_SuggestRelationshipLinks", params, { signal: options.signal });
  }

  async listKpis(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Kpi_ListByHub", params, { signal: options.signal });
  }

  async deleteKpi(params: HubParams & { kpiName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Kpi_Delete", params, { signal: options.signal });
  }

  async getKpi(params: HubParams & { kpiName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Kpi_Get", params, { signal: options.signal });
  }

  async createOrUpdateKpi(params: HubParams & { kpiName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Kpi_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async reprocessKpi(params: HubParams & { kpiName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Kpi_Reprocess", params, { signal: options.signal });
  }

  async listLinks(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Links_ListByHub", params, { signal: options.signal });
  }

  async deleteLink(params: HubParams & { linkName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Links_Delete", params, { signal: options.signal });
  }

  async getLink(params: HubParams & { linkName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Links_Get", params, { signal: options.signal });
  }

  async createOrUpdateLink(params: HubParams & { linkName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Links_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listProfiles(params: HubParams, query: { localeCode?: string } = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Profiles_ListByHub", params, { query: { "locale-code": query.localeCode }, signal: options.signal });
  }

  async deleteProfile(params: HubParams & { profileName: string }, query: { localeCode?: string } = {}, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Profiles_Delete", params, { query: { "locale-code": query.localeCode }, signal: options.signal });
  }

  async getProfile(params: HubParams & { profileName: string }, query: { localeCode?: string } = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Profiles_Get", params, { query: { "locale-code": query.localeCode }, signal: options.signal });
  }

  async createOrUpdateProfile(params: HubParams & { profileName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Profiles_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async getEnrichingKpis(params: HubParams & { profileName: string }, options: RequestOptions = {}): Promise<readonly Record<string, unknown>[]> {
    return this.op<readonly Record<string, unknown>[]>("Profiles_GetEnrichingKpis", params, { signal: options.signal });
  }

  async listRelationshipLinks(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("RelationshipLinks_ListByHub", params, { signal: options.signal });
  }

  async deleteRelationshipLink(params: HubParams & { relationshipLinkName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("RelationshipLinks_Delete", params, { signal: options.signal });
  }

  async getRelationshipLink(params: HubParams & { relationshipLinkName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("RelationshipLinks_Get", params, { signal: options.signal });
  }

  async createOrUpdateRelationshipLink(params: HubParams & { relationshipLinkName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("RelationshipLinks_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listRelationships(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Relationships_ListByHub", params, { signal: options.signal });
  }

  async deleteRelationship(params: HubParams & { relationshipName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Relationships_Delete", params, { signal: options.signal });
  }

  async getRelationship(params: HubParams & { relationshipName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Relationships_Get", params, { signal: options.signal });
  }

  async createOrUpdateRelationship(params: HubParams & { relationshipName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Relationships_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listRoleAssignments(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("RoleAssignments_ListByHub", params, { signal: options.signal });
  }

  async deleteRoleAssignment(params: HubParams & { assignmentName: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("RoleAssignments_Delete", params, { signal: options.signal });
  }

  async getRoleAssignment(params: HubParams & { assignmentName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("RoleAssignments_Get", params, { signal: options.signal });
  }

  async createOrUpdateRoleAssignment(params: HubParams & { assignmentName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("RoleAssignments_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listRoles(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Roles_ListByHub", params, { signal: options.signal });
  }

  async listViews(params: HubParams & { userId: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Views_ListByHub", params, { query: { userId: params.userId }, signal: options.signal });
  }

  async deleteView(params: HubParams & { viewName: string; userId: string }, options: RequestOptions = {}): Promise<void> {
    return this.opVoid("Views_Delete", params, { query: { userId: params.userId }, signal: options.signal });
  }

  async getView(params: HubParams & { viewName: string; userId: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Views_Get", params, { query: { userId: params.userId }, signal: options.signal });
  }

  async createOrUpdateView(params: HubParams & { viewName: string }, body: unknown, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("Views_CreateOrUpdate", params, { body, signal: options.signal });
  }

  async listWidgetTypes(params: HubParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("WidgetTypes_ListByHub", params, { signal: options.signal });
  }

  async getWidgetType(params: HubParams & { widgetTypeName: string }, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.op("WidgetTypes_Get", params, { signal: options.signal });
  }

  /** Single HTTP attempt loop: timeout, abort forwarding, retry and JSON decoding. */
  private async sendRaw(method: string, path: string, options: SendOptions): Promise<unknown> {
    assertSafeBody(options.body);
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    const secrets: Array<string | undefined> = [this.options.token];
    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelayMs = this.options.baseDelayMs ?? 50;
    const timeoutMs = this.options.timeoutMs ?? 15_000;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        assertSafeHeaders(this.options.headers);
        for (const [key, value] of Object.entries(this.options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = this.tokenRefresher ? await this.tokenRefresher.get() : this.options.token;
        if (token !== undefined) {
          assertSafeToken(token);
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseJsonOrText(text);
        if (response.ok) {
          if (text.length > 0 && parsed === text) {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, redactValue(text, secrets));
          }
          return parsed;
        }
        if (isRetryableStatus(response.status) && attempt < maxRetries) {
          await sleep(backoffDelay(attempt, baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiError(redactText(`HTTP ${response.status} for ${method} ${path}`, secrets), response.status, redactValue(parsed, secrets));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactText(error.message, secrets));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new CustomerInsightsClient(options)`. */
export function createClient(options: ClientOptions = {}): CustomerInsightsClient {
  return new CustomerInsightsClient(options);
}
