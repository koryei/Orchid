/**
 * Zero-dependency TypeScript SDK for the VTEX Subscriptions API (v3).
 *
 * Everything here is built on Web Standards only: `fetch`, `URL`, `Headers`
 * and `AbortController`. No runtime npm dependency is required.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryValue = string | number | boolean | null | undefined;

export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

export interface JsonObject {
  [key: string]: JsonValue;
}

export interface SdkEndpoint {
  method: HttpMethod;
  path: string;
  operationId: string;
}

export const DEFAULT_BASE_URL = "https://vtex.local";

export const API_TITLE = "Subscriptions API (v3)";

export const API_VERSION = "1.0";

/** Canonical OpenAPI path templates shared by the SDK and the MCP server. */
export const API_PATHS = {
  cycles: "/api/rns/pub/cycles",
  cycle: "/api/rns/pub/cycles/{cycleId}",
  cycleRetry: "/api/rns/pub/cycles/{cycleId}/retry",
  subscriptions: "/api/rns/pub/subscriptions",
  subscriptionsSimulate: "/api/rns/pub/subscriptions/simulate",
  subscription: "/api/rns/pub/subscriptions/{id}",
  subscriptionItems: "/api/rns/pub/subscriptions/{id}/items",
  subscriptionItem: "/api/rns/pub/subscriptions/{id}/items/{itemId}",
  subscriptionSimulate: "/api/rns/pub/subscriptions/{id}/simulate",
  conversationMessages: "/api/rns/pub/subscriptions/{subscriptionId}/conversation-message",
  plans: "/api/rns/pvt/plans",
  plan: "/api/rns/pvt/plans/{id}",
  reports: "/api/rns/pvt/reports",
  reportDocuments: "/api/rns/pvt/reports/{reportName}/documents",
  reportDocument: "/api/rns/pvt/reports/{reportName}/documents/{documentId}",
  settings: "/api/rns/settings",
} as const;

export interface SubscriptionsClientOptions {
  /** API host, for example `https://mystore.vtexcommercestable.com.br`. */
  baseUrl?: string;
  /** VTEX `X-VTEX-API-AppKey` credential. */
  appKey?: string;
  /** VTEX `X-VTEX-API-AppToken` credential. */
  appToken?: string;
  /** Abort the request after this many milliseconds. `0` disables the timer. */
  timeoutMs?: number;
  /** Custom fetch implementation, useful for tests and edge runtimes. */
  fetch?: typeof fetch;
}

export interface CallOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface QueryCallOptions<Q> extends CallOptions {
  query?: Q;
}

export interface BodyCallOptions<B> extends CallOptions {
  body: B;
}

export interface RequestOptions {
  query?: object;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response returned by the API. */
export class SubscriptionsApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message?: string) {
    super(message ?? `VTEX Subscriptions API request failed with status ${status}`);
    this.name = "SubscriptionsApiError";
    this.status = status;
    this.body = body;
  }
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

function applyQuery(url: URL, query?: object): void {
  if (!query) return;
  for (const key of Object.keys(query)) {
    const value = (query as Record<string, QueryValue>)[key];
    if (value === undefined || value === null) continue;
    url.searchParams.set(key, String(value));
  }
}

export interface Frequency {
  interval?: number;
  periodicity?: number;
  periodicityAsString?: string | null;
}

export interface FrequencyRequest {
  interval: number;
  periodicity: string | null;
}

export interface FrequencyResponse {
  interval: number;
  periodicity: string | null;
}

export interface ValidityRequest {
  begin?: string | null;
  end?: string | null;
}

export interface ValidityResponse {
  begin: string;
  end?: string | null;
}

export interface PlanThinRequest {
  frequency: FrequencyRequest;
  id?: string | null;
  purchaseDay?: string | null;
  validity?: ValidityRequest;
}

export interface PlanResponse {
  frequency: FrequencyResponse;
  id: string | null;
  purchaseDay: number;
  validity: ValidityResponse;
}

export interface PaymentMethodThinRequest {
  installments?: number | null;
  paymentAccountId?: string | null;
  paymentSystem: string | null;
}

export interface PurchaseSettingsThinRequest {
  paymentMethod: PaymentMethodThinRequest;
  salesChannel?: string;
}

export interface PaymentMethodResponse {
  installments?: number | null;
  paymentAccountId?: string | null;
  paymentSystem: string | null;
}

export interface PurchaseSettingsResponse {
  currencyCode: string | null;
  paymentMethod: PaymentMethodResponse;
}

export interface ShippingAddress {
  addressId: string | null;
  addressType: string | null;
}

export interface SubscriptionThinItemRequest {
  manualPrice?: number | null;
  quantity?: number;
  skuId?: string | null;
}

export interface SubscriptionItemResponse {
  id: string | null;
  isSkipped: boolean;
  manualPrice?: number | null;
  originalOrderId?: string | null;
  quantity: number;
  skuId: string | null;
  status: string | null;
}

export interface SubscriptionGroupRequest {
  catalogAttachment?: string | null;
  customerEmail?: string | null;
  items?: SubscriptionThinItemRequest[] | null;
  nextPurchaseDate?: string | null;
  plan?: PlanThinRequest;
  purchaseSettings?: PurchaseSettingsThinRequest;
  shippingAddress?: ShippingAddress;
  status?: string | null;
  title?: string | null;
}

export interface SubscriptionGroupResponse {
  createdAt: string;
  customerEmail: string | null;
  customerId: string | null;
  cycleCount: number;
  id: string | null;
  isSkipped: boolean;
  items?: SubscriptionItemResponse[] | null;
  lastPurchaseDate?: string | null;
  lastUpdate: string;
  nextPurchaseDate: string;
  plan: PlanResponse;
  purchaseSettings: PurchaseSettingsResponse;
  shippingAddress: ShippingAddress;
  status: string | null;
  title?: string | null;
}

export interface UpdateItemInput {
  isSkipped?: boolean | null;
  manualPrice?: number | null;
  quantity?: number;
  status?: string | null;
}

export interface SubscriptionUpdateRequestV3 {
  isSkipped?: boolean | null;
  plan?: PlanThinRequest;
  purchaseSettings?: PurchaseSettingsThinRequest;
  shippingAddress?: ShippingAddress;
  status?: string | null;
  title?: string | null;
}

export interface SimulationItemResult {
  id?: string | null;
  quantity?: number;
  status?: number;
  statusName?: string | null;
  unitPrice?: number | null;
}

export interface Totalization {
  id?: string | null;
  value?: number;
}

export interface ShippingEstimate {
  allItemsMatched?: boolean;
  estimate?: string | null;
  estimateDeliveryDate?: string | null;
  name?: string | null;
  nextPurchaseDate?: string;
}

export interface SimulateResponseVO {
  shippingEstimate?: ShippingEstimate;
  simulateResponse?: JsonObject;
  simulationItems?: SimulationItemResult[] | null;
  totals?: Totalization[] | null;
}

export interface SubscriptionCycleResponse {
  context?: JsonObject;
  customerEmail?: string | null;
  cycleCount?: number;
  date?: string;
  id?: string | null;
  isInRetry?: boolean;
  lastUpdate?: string;
  message?: string | null;
  orderInfo?: JsonObject;
  simulationItems?: SimulationItemResult[] | null;
  status?: string | null;
  subscriptionId?: string | null;
}

export interface StorePlan {
  frequencies?: Frequency[] | null;
  id: string | null;
}

export interface SubscriptionReportParam {
  name?: string | null;
  type?: string | null;
  value?: JsonValue;
}

export interface SubscriptionReport {
  account?: string | null;
  description?: string | null;
  entity?: string | null;
  key?: string | null;
  name?: string | null;
  params?: SubscriptionReportParam[] | null;
  query?: string | null;
  requesterEmail?: string | null;
  schema?: string | null;
}

export interface ReportResponse {
  canceled?: boolean;
  completedDate?: string | null;
  email?: string | null;
  enqueueDate?: string | null;
  errorCount?: number | null;
  finished?: boolean;
  id?: string | null;
  lastErrorMessage?: string | null;
  lastUpdateTime?: string | null;
  linkToDownload?: string | null;
  outputType?: string | null;
  percentageProcessed?: number;
  recordsProcessed?: number;
  recordsSum?: number | null;
  startDate?: string | null;
  statusMessage?: string | null;
  zipped?: boolean;
}

export interface Settings {
  defaultSla: string | null;
  deliveryChannels: string[];
  executionHourInUtc: number;
  isMultipleInstallmentsEnabledOnCreation: boolean;
  isMultipleInstallmentsEnabledOnUpdate: boolean;
  isUsingV3: boolean;
  manualPriceAllowed: boolean;
  onMigrationProcess: boolean;
  orderCustomDataAppId: string | null;
  postponeExpiration: boolean;
  randomIdGeneration: boolean;
  slaOption: string;
  useItemPriceFromOriginalOrder: boolean;
  workflowVersion: string;
}

export interface ConversationParticipant {
  aliasMaskType?: string;
  conversationRelatedTo?: string;
  conversationSubject?: string;
  email?: string;
  emailAlias?: string;
  name?: string;
  role?: string;
}

export interface ConversationMessage {
  attachmentNames?: string[];
  body?: string;
  date?: string;
  firstWords?: string;
  from?: ConversationParticipant;
  hasAttachment?: boolean;
  id?: string;
  subject?: string;
  to?: ConversationParticipant[];
}

export interface ListCyclesQuery {
  beginDate?: string | null;
  endDate?: string | null;
  subscriptionId?: string | null;
  customerEmail?: string | null;
  status?: string | null;
  page?: number;
  size?: number;
}

export interface ListSubscriptionsQuery {
  customerEmail?: string | null;
  status?: string | null;
  addressId?: string | null;
  paymentId?: string | null;
  planId?: string | null;
  nextPurchaseDate?: string | null;
  originalOrderId?: string | null;
  page?: number;
  size?: number;
}

export interface ListPlansQuery {
  periodicity?: string | null;
  interval?: string | null;
  page?: number;
  size?: number;
}

export interface GenerateReportQuery {
  email?: string;
  beginDate?: string;
  endDate?: string;
}

/** Complete manifest of every `(METHOD, path)` pair implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "GET", path: API_PATHS.cycles, operationId: "listCycles" },
  { method: "GET", path: API_PATHS.cycle, operationId: "getCycle" },
  { method: "POST", path: API_PATHS.cycleRetry, operationId: "retryCycle" },
  { method: "GET", path: API_PATHS.subscriptions, operationId: "listSubscriptions" },
  { method: "POST", path: API_PATHS.subscriptions, operationId: "createSubscription" },
  { method: "POST", path: API_PATHS.subscriptionsSimulate, operationId: "simulateSubscriptionTemplate" },
  { method: "GET", path: API_PATHS.subscription, operationId: "getSubscription" },
  { method: "PATCH", path: API_PATHS.subscription, operationId: "updateSubscription" },
  { method: "POST", path: API_PATHS.subscriptionItems, operationId: "addSubscriptionItem" },
  { method: "DELETE", path: API_PATHS.subscriptionItem, operationId: "removeSubscriptionItem" },
  { method: "PATCH", path: API_PATHS.subscriptionItem, operationId: "updateSubscriptionItem" },
  { method: "POST", path: API_PATHS.subscriptionSimulate, operationId: "simulateSubscription" },
  { method: "GET", path: API_PATHS.conversationMessages, operationId: "getConversationMessages" },
  { method: "GET", path: API_PATHS.plans, operationId: "listPlans" },
  { method: "GET", path: API_PATHS.plan, operationId: "getPlan" },
  { method: "GET", path: API_PATHS.reports, operationId: "listReportTemplates" },
  { method: "POST", path: API_PATHS.reportDocuments, operationId: "generateReport" },
  { method: "GET", path: API_PATHS.reportDocument, operationId: "getReportDocument" },
  { method: "GET", path: API_PATHS.settings, operationId: "getSettings" },
  { method: "POST", path: API_PATHS.settings, operationId: "editSettings" },
];

export class SubscriptionsClient {
  readonly baseUrl: string;
  readonly appKey: string | undefined;
  readonly appToken: string | undefined;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: SubscriptionsClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.timeoutMs = options.timeoutMs ?? 0;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  /** Perform an arbitrary request against the API using Web Standards only. */
  async request<T>(
    method: HttpMethod,
    template: string,
    params: Record<string, string> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = new URL(this.baseUrl + fillPath(template, params));
    applyQuery(url, options.query);

    const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
    if (this.appKey) headers.set("X-VTEX-API-AppKey", this.appKey);
    if (this.appToken) headers.set("X-VTEX-API-AppToken", this.appToken);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    const controller = new AbortController();
    const signal = options.signal ?? controller.signal;
    const timer: ReturnType<typeof setTimeout> | undefined =
      options.signal || this.timeoutMs <= 0 ? undefined : setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const init: RequestInit = { method, headers, signal };
      if (options.body !== undefined) init.body = JSON.stringify(options.body);
      const doFetch = this.fetchImpl;
      const response = await doFetch(url.toString(), init);
      const text = await response.text();
      if (!response.ok) throw new SubscriptionsApiError(response.status, text);
      if (text.length === 0) return null as unknown as T;
      return JSON.parse(text) as T;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  /** List cycles filtering by some arguments. `GET /api/rns/pub/cycles` */
  listCycles(options?: QueryCallOptions<ListCyclesQuery>): Promise<SubscriptionCycleResponse[]> {
    return this.request<SubscriptionCycleResponse[]>("GET", API_PATHS.cycles, {}, options);
  }

  /** Retrieve a specific cycle by its ID. `GET /api/rns/pub/cycles/{cycleId}` */
  getCycle(cycleId: string, options?: CallOptions): Promise<SubscriptionCycleResponse> {
    return this.request<SubscriptionCycleResponse>("GET", API_PATHS.cycle, { cycleId }, options);
  }

  /** Rerun a cycle that is currently in error state. `POST /api/rns/pub/cycles/{cycleId}/retry` */
  retryCycle(cycleId: string, options?: CallOptions): Promise<void> {
    return this.request<void>("POST", API_PATHS.cycleRetry, { cycleId }, options);
  }

  /** List subscriptions filtering by some arguments. `GET /api/rns/pub/subscriptions` */
  listSubscriptions(options?: QueryCallOptions<ListSubscriptionsQuery>): Promise<SubscriptionGroupResponse[]> {
    return this.request<SubscriptionGroupResponse[]>("GET", API_PATHS.subscriptions, {}, options);
  }

  /** Create a new subscription. `POST /api/rns/pub/subscriptions` */
  createSubscription(options: BodyCallOptions<SubscriptionGroupRequest>): Promise<SubscriptionGroupResponse> {
    return this.request<SubscriptionGroupResponse>("POST", API_PATHS.subscriptions, {}, options);
  }

  /** Simulate an order for a subscription template. `POST /api/rns/pub/subscriptions/simulate` */
  simulateSubscriptionTemplate(options: BodyCallOptions<SubscriptionGroupRequest>): Promise<SimulateResponseVO> {
    return this.request<SimulateResponseVO>("POST", API_PATHS.subscriptionsSimulate, {}, options);
  }

  /** Retrieve a specific subscription by its ID. `GET /api/rns/pub/subscriptions/{id}` */
  getSubscription(id: string, options?: CallOptions): Promise<SubscriptionGroupResponse> {
    return this.request<SubscriptionGroupResponse>("GET", API_PATHS.subscription, { id }, options);
  }

  /** Update a specific subscription. `PATCH /api/rns/pub/subscriptions/{id}` */
  updateSubscription(
    id: string,
    options: BodyCallOptions<SubscriptionUpdateRequestV3>
  ): Promise<SubscriptionGroupResponse> {
    return this.request<SubscriptionGroupResponse>("PATCH", API_PATHS.subscription, { id }, options);
  }

  /** Add a new item to a given subscription. `POST /api/rns/pub/subscriptions/{id}/items` */
  addSubscriptionItem(
    id: string,
    options: BodyCallOptions<SubscriptionThinItemRequest>
  ): Promise<SubscriptionGroupResponse> {
    return this.request<SubscriptionGroupResponse>("POST", API_PATHS.subscriptionItems, { id }, options);
  }

  /** Remove a specific item from a given subscription. `DELETE /api/rns/pub/subscriptions/{id}/items/{itemId}` */
  removeSubscriptionItem(id: string, itemId: string, options?: CallOptions): Promise<void> {
    return this.request<void>("DELETE", API_PATHS.subscriptionItem, { id, itemId }, options);
  }

  /** Edit a given item on a specific subscription. `PATCH /api/rns/pub/subscriptions/{id}/items/{itemId}` */
  updateSubscriptionItem(
    id: string,
    itemId: string,
    options: BodyCallOptions<UpdateItemInput>
  ): Promise<SubscriptionGroupResponse> {
    return this.request<SubscriptionGroupResponse>("PATCH", API_PATHS.subscriptionItem, { id, itemId }, options);
  }

  /** Simulate the current prices for a specific subscription. `POST /api/rns/pub/subscriptions/{id}/simulate` */
  simulateSubscription(id: string, options?: CallOptions): Promise<SimulateResponseVO> {
    return this.request<SimulateResponseVO>("POST", API_PATHS.subscriptionSimulate, { id }, options);
  }

  /** Retrieve all conversation messages sent regarding a given subscription. `GET /api/rns/pub/subscriptions/{subscriptionId}/conversation-message` */
  getConversationMessages(subscriptionId: string, options?: CallOptions): Promise<ConversationMessage[]> {
    return this.request<ConversationMessage[]>(
      "GET",
      API_PATHS.conversationMessages,
      { subscriptionId },
      options
    );
  }

  /** List plans filtering by some arguments. `GET /api/rns/pvt/plans` */
  listPlans(options?: QueryCallOptions<ListPlansQuery>): Promise<StorePlan[]> {
    return this.request<StorePlan[]>("GET", API_PATHS.plans, {}, options);
  }

  /** Retrieve a specific plan by its ID. `GET /api/rns/pvt/plans/{id}` */
  getPlan(id: string, options?: CallOptions): Promise<StorePlan> {
    return this.request<StorePlan>("GET", API_PATHS.plan, { id }, options);
  }

  /** List all report templates available. `GET /api/rns/pvt/reports` */
  listReportTemplates(options?: CallOptions): Promise<SubscriptionReport[]> {
    return this.request<SubscriptionReport[]>("GET", API_PATHS.reports, {}, options);
  }

  /** Generate a report as a CSV file and send it by email. `POST /api/rns/pvt/reports/{reportName}/documents` */
  generateReport(
    reportName: string,
    options?: QueryCallOptions<GenerateReportQuery>
  ): Promise<ReportResponse> {
    return this.request<ReportResponse>("POST", API_PATHS.reportDocuments, { reportName }, options);
  }

  /** Retrieve a specific report document by its ID. `GET /api/rns/pvt/reports/{reportName}/documents/{documentId}` */
  getReportDocument(reportName: string, documentId: string, options?: CallOptions): Promise<ReportResponse> {
    return this.request<ReportResponse>(
      "GET",
      API_PATHS.reportDocument,
      { reportName, documentId },
      options
    );
  }

  /** Get the Subscriptions settings of the store. `GET /api/rns/settings` */
  getSettings(options?: CallOptions): Promise<Settings> {
    return this.request<Settings>("GET", API_PATHS.settings, {}, options);
  }

  /** Edit the Subscriptions settings of the store. `POST /api/rns/settings` */
  editSettings(options: BodyCallOptions<Settings>): Promise<Settings> {
    return this.request<Settings>("POST", API_PATHS.settings, {}, options);
  }
}

/** Convenience factory mirroring the `new SubscriptionsClient(...)` constructor. */
export function createSubscriptionsClient(options: SubscriptionsClientOptions = {}): SubscriptionsClient {
  return new SubscriptionsClient(options);
}
