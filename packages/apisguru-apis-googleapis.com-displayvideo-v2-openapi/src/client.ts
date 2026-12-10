import { encodeBody } from "./body";

/**
 * Zero-dependency TypeScript SDK for the Display & Video 360 API v2
 * (`apisguru-apis-googleapis.com-displayvideo-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type OperationRow = readonly [
  method: string,
  path: string,
  operationId: string,
  hasBody?: boolean
];

const OPERATIONS: readonly OperationRow[] = [
  ["GET", "/download/{resourceName}", "displayvideo.media.download"],
  ["POST", "/media/{resourceName}", "displayvideo.media.upload", true],
  ["GET", "/v2/advertisers", "displayvideo.advertisers.list"],
  ["POST", "/v2/advertisers", "displayvideo.advertisers.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}", "displayvideo.advertisers.delete"],
  ["GET", "/v2/advertisers/{advertiserId}", "displayvideo.advertisers.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}", "displayvideo.advertisers.patch", true],
  ["POST", "/v2/advertisers/{advertiserId}/assets", "displayvideo.advertisers.assets.upload", true],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns", "displayvideo.advertisers.campaigns.list"],
  ["POST", "/v2/advertisers/{advertiserId}/campaigns", "displayvideo.advertisers.campaigns.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}", "displayvideo.advertisers.campaigns.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}", "displayvideo.advertisers.campaigns.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}", "displayvideo.advertisers.campaigns.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.list"],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.campaigns.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/campaigns/{campaignId}:listAssignedTargetingOptions", "displayvideo.advertisers.campaigns.listAssignedTargetingOptions"],
  ["GET", "/v2/advertisers/{advertiserId}/channels", "displayvideo.advertisers.channels.list"],
  ["POST", "/v2/advertisers/{advertiserId}/channels", "displayvideo.advertisers.channels.create", true],
  ["PATCH", "/v2/advertisers/{advertiserId}/channels/{channelId}", "displayvideo.advertisers.channels.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites", "displayvideo.advertisers.channels.sites.list"],
  ["DELETE", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites/{urlOrAppId}", "displayvideo.advertisers.channels.sites.delete"],
  ["POST", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites:bulkEdit", "displayvideo.advertisers.channels.sites.bulkEdit", true],
  ["POST", "/v2/advertisers/{advertiserId}/channels/{channelId}/sites:replace", "displayvideo.advertisers.channels.sites.replace", true],
  ["GET", "/v2/advertisers/{advertiserId}/creatives", "displayvideo.advertisers.creatives.list"],
  ["POST", "/v2/advertisers/{advertiserId}/creatives", "displayvideo.advertisers.creatives.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/creatives/{creativeId}", "displayvideo.advertisers.creatives.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/creatives/{creativeId}", "displayvideo.advertisers.creatives.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/creatives/{creativeId}", "displayvideo.advertisers.creatives.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders", "displayvideo.advertisers.insertionOrders.list"],
  ["POST", "/v2/advertisers/{advertiserId}/insertionOrders", "displayvideo.advertisers.insertionOrders.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}", "displayvideo.advertisers.insertionOrders.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}", "displayvideo.advertisers.insertionOrders.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}", "displayvideo.advertisers.insertionOrders.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.insertionOrders.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/insertionOrders/{insertionOrderId}:listAssignedTargetingOptions", "displayvideo.advertisers.insertionOrders.listAssignedTargetingOptions"],
  ["GET", "/v2/advertisers/{advertiserId}/invoices", "displayvideo.advertisers.invoices.list"],
  ["GET", "/v2/advertisers/{advertiserId}/invoices:lookupInvoiceCurrency", "displayvideo.advertisers.invoices.lookupInvoiceCurrency"],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems", "displayvideo.advertisers.lineItems.list"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems", "displayvideo.advertisers.lineItems.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}", "displayvideo.advertisers.lineItems.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}", "displayvideo.advertisers.lineItems.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}", "displayvideo.advertisers.lineItems.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.lineItems.targetingTypes.assignedTargetingOptions.get"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems/{lineItemId}:duplicate", "displayvideo.advertisers.lineItems.duplicate", true],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems:bulkEditAssignedTargetingOptions", "displayvideo.advertisers.lineItems.bulkEditAssignedTargetingOptions", true],
  ["GET", "/v2/advertisers/{advertiserId}/lineItems:bulkListAssignedTargetingOptions", "displayvideo.advertisers.lineItems.bulkListAssignedTargetingOptions"],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems:bulkUpdate", "displayvideo.advertisers.lineItems.bulkUpdate", true],
  ["POST", "/v2/advertisers/{advertiserId}/lineItems:generateDefault", "displayvideo.advertisers.lineItems.generateDefault", true],
  ["GET", "/v2/advertisers/{advertiserId}/locationLists", "displayvideo.advertisers.locationLists.list"],
  ["POST", "/v2/advertisers/{advertiserId}/locationLists", "displayvideo.advertisers.locationLists.create", true],
  ["PATCH", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}", "displayvideo.advertisers.locationLists.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations", "displayvideo.advertisers.locationLists.assignedLocations.list"],
  ["POST", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations", "displayvideo.advertisers.locationLists.assignedLocations.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations/{assignedLocationId}", "displayvideo.advertisers.locationLists.assignedLocations.delete"],
  ["POST", "/v2/advertisers/{advertiserId}/locationLists/{locationListId}/assignedLocations:bulkEdit", "displayvideo.advertisers.locationLists.assignedLocations.bulkEdit", true],
  ["GET", "/v2/advertisers/{advertiserId}/manualTriggers", "displayvideo.advertisers.manualTriggers.list"],
  ["POST", "/v2/advertisers/{advertiserId}/manualTriggers", "displayvideo.advertisers.manualTriggers.create", true],
  ["GET", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}", "displayvideo.advertisers.manualTriggers.get"],
  ["PATCH", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}", "displayvideo.advertisers.manualTriggers.patch", true],
  ["POST", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}:activate", "displayvideo.advertisers.manualTriggers.activate", true],
  ["POST", "/v2/advertisers/{advertiserId}/manualTriggers/{triggerId}:deactivate", "displayvideo.advertisers.manualTriggers.deactivate", true],
  ["GET", "/v2/advertisers/{advertiserId}/negativeKeywordLists", "displayvideo.advertisers.negativeKeywordLists.list"],
  ["POST", "/v2/advertisers/{advertiserId}/negativeKeywordLists", "displayvideo.advertisers.negativeKeywordLists.create", true],
  ["PATCH", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}", "displayvideo.advertisers.negativeKeywordLists.patch", true],
  ["GET", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.list"],
  ["DELETE", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords/{keywordValue}", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.delete"],
  ["POST", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords:bulkEdit", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.bulkEdit", true],
  ["POST", "/v2/advertisers/{advertiserId}/negativeKeywordLists/{negativeKeywordListId}/negativeKeywords:replace", "displayvideo.advertisers.negativeKeywordLists.negativeKeywords.replace", true],
  ["GET", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/advertisers/{advertiserId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroupAds", "displayvideo.advertisers.youtubeAdGroupAds.list"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroupAds/{youtubeAdGroupAdId}", "displayvideo.advertisers.youtubeAdGroupAds.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups", "displayvideo.advertisers.youtubeAdGroups.list"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups/{youtubeAdGroupId}", "displayvideo.advertisers.youtubeAdGroups.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups/{youtubeAdGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.advertisers.youtubeAdGroups.targetingTypes.assignedTargetingOptions.list"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups/{youtubeAdGroupId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.advertisers.youtubeAdGroups.targetingTypes.assignedTargetingOptions.get"],
  ["GET", "/v2/advertisers/{advertiserId}/youtubeAdGroups:bulkListAdGroupAssignedTargetingOptions", "displayvideo.advertisers.youtubeAdGroups.bulkListAdGroupAssignedTargetingOptions"],
  ["GET", "/v2/advertisers/{advertiserId}:audit", "displayvideo.advertisers.audit"],
  ["POST", "/v2/advertisers/{advertiserId}:editAssignedTargetingOptions", "displayvideo.advertisers.editAssignedTargetingOptions", true],
  ["GET", "/v2/advertisers/{advertiserId}:listAssignedTargetingOptions", "displayvideo.advertisers.listAssignedTargetingOptions"],
  ["GET", "/v2/combinedAudiences", "displayvideo.combinedAudiences.list"],
  ["GET", "/v2/combinedAudiences/{combinedAudienceId}", "displayvideo.combinedAudiences.get"],
  ["GET", "/v2/customBiddingAlgorithms", "displayvideo.customBiddingAlgorithms.list"],
  ["POST", "/v2/customBiddingAlgorithms", "displayvideo.customBiddingAlgorithms.create", true],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}", "displayvideo.customBiddingAlgorithms.get"],
  ["PATCH", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}", "displayvideo.customBiddingAlgorithms.patch", true],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts", "displayvideo.customBiddingAlgorithms.scripts.list"],
  ["POST", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts", "displayvideo.customBiddingAlgorithms.scripts.create", true],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}/scripts/{customBiddingScriptId}", "displayvideo.customBiddingAlgorithms.scripts.get"],
  ["GET", "/v2/customBiddingAlgorithms/{customBiddingAlgorithmId}:uploadScript", "displayvideo.customBiddingAlgorithms.uploadScript"],
  ["GET", "/v2/customLists", "displayvideo.customLists.list"],
  ["GET", "/v2/customLists/{customListId}", "displayvideo.customLists.get"],
  ["GET", "/v2/firstAndThirdPartyAudiences", "displayvideo.firstAndThirdPartyAudiences.list"],
  ["POST", "/v2/firstAndThirdPartyAudiences", "displayvideo.firstAndThirdPartyAudiences.create", true],
  ["GET", "/v2/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}", "displayvideo.firstAndThirdPartyAudiences.get"],
  ["PATCH", "/v2/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}", "displayvideo.firstAndThirdPartyAudiences.patch", true],
  ["POST", "/v2/firstAndThirdPartyAudiences/{firstAndThirdPartyAudienceId}:editCustomerMatchMembers", "displayvideo.firstAndThirdPartyAudiences.editCustomerMatchMembers", true],
  ["GET", "/v2/floodlightGroups/{floodlightGroupId}", "displayvideo.floodlightGroups.get"],
  ["GET", "/v2/floodlightGroups/{floodlightGroupId}/floodlightActivities", "displayvideo.floodlightGroups.floodlightActivities.list"],
  ["GET", "/v2/floodlightGroups/{floodlightGroupId}/floodlightActivities/{floodlightActivityId}", "displayvideo.floodlightGroups.floodlightActivities.get"],
  ["GET", "/v2/googleAudiences", "displayvideo.googleAudiences.list"],
  ["GET", "/v2/googleAudiences/{googleAudienceId}", "displayvideo.googleAudiences.get"],
  ["GET", "/v2/guaranteedOrders", "displayvideo.guaranteedOrders.list"],
  ["POST", "/v2/guaranteedOrders", "displayvideo.guaranteedOrders.create", true],
  ["GET", "/v2/guaranteedOrders/{guaranteedOrderId}", "displayvideo.guaranteedOrders.get"],
  ["PATCH", "/v2/guaranteedOrders/{guaranteedOrderId}", "displayvideo.guaranteedOrders.patch", true],
  ["POST", "/v2/guaranteedOrders/{guaranteedOrderId}:editGuaranteedOrderReadAccessors", "displayvideo.guaranteedOrders.editGuaranteedOrderReadAccessors", true],
  ["GET", "/v2/inventorySourceGroups", "displayvideo.inventorySourceGroups.list"],
  ["POST", "/v2/inventorySourceGroups", "displayvideo.inventorySourceGroups.create", true],
  ["DELETE", "/v2/inventorySourceGroups/{inventorySourceGroupId}", "displayvideo.inventorySourceGroups.delete"],
  ["GET", "/v2/inventorySourceGroups/{inventorySourceGroupId}", "displayvideo.inventorySourceGroups.get"],
  ["GET", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources", "displayvideo.inventorySourceGroups.assignedInventorySources.list"],
  ["POST", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources", "displayvideo.inventorySourceGroups.assignedInventorySources.create", true],
  ["DELETE", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources/{assignedInventorySourceId}", "displayvideo.inventorySourceGroups.assignedInventorySources.delete"],
  ["POST", "/v2/inventorySourceGroups/{inventorySourceGroupId}/assignedInventorySources:bulkEdit", "displayvideo.inventorySourceGroups.assignedInventorySources.bulkEdit", true],
  ["GET", "/v2/inventorySources", "displayvideo.inventorySources.list"],
  ["POST", "/v2/inventorySources", "displayvideo.inventorySources.create", true],
  ["GET", "/v2/inventorySources/{inventorySourceId}", "displayvideo.inventorySources.get"],
  ["PATCH", "/v2/inventorySources/{inventorySourceId}", "displayvideo.inventorySources.patch", true],
  ["POST", "/v2/inventorySources/{inventorySourceId}:editInventorySourceReadWriteAccessors", "displayvideo.inventorySources.editInventorySourceReadWriteAccessors", true],
  ["GET", "/v2/partners", "displayvideo.partners.list"],
  ["GET", "/v2/partners/{partnerId}", "displayvideo.partners.get"],
  ["GET", "/v2/partners/{partnerId}/channels", "displayvideo.partners.channels.list"],
  ["POST", "/v2/partners/{partnerId}/channels", "displayvideo.partners.channels.create", true],
  ["PATCH", "/v2/partners/{partnerId}/channels/{channelId}", "displayvideo.partners.channels.patch", true],
  ["GET", "/v2/partners/{partnerId}/channels/{channelId}/sites", "displayvideo.partners.channels.sites.list"],
  ["DELETE", "/v2/partners/{partnerId}/channels/{channelId}/sites/{urlOrAppId}", "displayvideo.partners.channels.sites.delete"],
  ["POST", "/v2/partners/{partnerId}/channels/{channelId}/sites:bulkEdit", "displayvideo.partners.channels.sites.bulkEdit", true],
  ["POST", "/v2/partners/{partnerId}/channels/{channelId}/sites:replace", "displayvideo.partners.channels.sites.replace", true],
  ["GET", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.partners.targetingTypes.assignedTargetingOptions.list"],
  ["POST", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions", "displayvideo.partners.targetingTypes.assignedTargetingOptions.create", true],
  ["DELETE", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.partners.targetingTypes.assignedTargetingOptions.delete"],
  ["GET", "/v2/partners/{partnerId}/targetingTypes/{targetingType}/assignedTargetingOptions/{assignedTargetingOptionId}", "displayvideo.partners.targetingTypes.assignedTargetingOptions.get"],
  ["POST", "/v2/partners/{partnerId}:editAssignedTargetingOptions", "displayvideo.partners.editAssignedTargetingOptions", true],
  ["POST", "/v2/sdfdownloadtasks", "displayvideo.sdfdownloadtasks.create", true],
  ["GET", "/v2/targetingTypes/{targetingType}/targetingOptions", "displayvideo.targetingTypes.targetingOptions.list"],
  ["GET", "/v2/targetingTypes/{targetingType}/targetingOptions/{targetingOptionId}", "displayvideo.targetingTypes.targetingOptions.get"],
  ["POST", "/v2/targetingTypes/{targetingType}/targetingOptions:search", "displayvideo.targetingTypes.targetingOptions.search", true],
  ["GET", "/v2/users", "displayvideo.users.list"],
  ["POST", "/v2/users", "displayvideo.users.create", true],
  ["DELETE", "/v2/users/{userId}", "displayvideo.users.delete"],
  ["GET", "/v2/users/{userId}", "displayvideo.users.get"],
  ["PATCH", "/v2/users/{userId}", "displayvideo.users.patch", true],
  ["POST", "/v2/users/{userId}:bulkEditAssignedUserRoles", "displayvideo.users.bulkEditAssignedUserRoles", true],
  ["GET", "/v2/{name}", "displayvideo.sdfdownloadtasks.operations.get"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

interface OperationEntry {
  readonly spec: EndpointSpec;
  readonly hasBody: boolean;
}

const OPERATION_INDEX: ReadonlyMap<string, OperationEntry> = new Map(
  OPERATIONS.map(([method, path, operationId, hasBody]) => [
    `${method} ${path}`,
    { spec: { method, path, operationId }, hasBody: hasBody === true },
  ])
);

const OPERATION_ID_INDEX: ReadonlyMap<string, OperationEntry> = new Map(
  [...OPERATION_INDEX.values()].map((entry) => [entry.spec.operationId, entry])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** A JSON value. */
export type JsonPrimitive = string | number | boolean | null;
export type Json = JsonPrimitive | Json[] | { [key: string]: Json };

/** Value accepted as a query-string parameter (arrays are exploded). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a request body. */
export type BodyValue = Json | Blob | ArrayBuffer | Uint8Array | FormData;

/** Per-call options. */
export interface RequestOptions {
  readonly pathParams?: Readonly<Record<string, PathValue>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: BodyValue;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link DisplayVideoClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key sent as `X-Goog-Api-Key`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Base URL of the Display & Video 360 API. */
export const DEFAULT_BASE_URL = "https://displayvideo.googleapis.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map(encodeURIComponent).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the Display & Video 360 API.
 *
 * @example
 * const client = new DisplayVideoClient({ accessToken });
 * const advertisers = await client.call("displayvideo.advertisers.list", {
 *   query: { partnerId: "123" },
 * });
 */
export class DisplayVideoClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** All operations this client can execute. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Find an operation by its OpenAPI operationId. */
  operation(operationId: string): EndpointSpec | undefined {
    return OPERATION_ID_INDEX.get(operationId)?.spec;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, PathValue>> = {},
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an operation by OpenAPI operationId. */
  async call(operationId: string, options: RequestOptions = {}): Promise<Json> {
    const entry = OPERATION_ID_INDEX.get(operationId);
    if (!entry) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request(entry.spec.method, entry.spec.path, options);
  }

  /** Execute an operation by HTTP method and OpenAPI path. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<Json> {
    const methodUpper = method.toUpperCase();
    const entry = OPERATION_INDEX.get(`${methodUpper} ${path}`);
    if (!entry) {
      throw new Error(`Unknown operation: ${methodUpper} ${path}`);
    }
    const url = this.buildUrl(path, options.pathParams ?? {}, options.query);
    const encoded = options.body === undefined ? undefined : encodeBody(options.body);
    const idempotent =
      methodUpper === "GET" || methodUpper === "HEAD" || options.body === undefined;
    const attempts = idempotent ? this.maxRetries : 0;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= attempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: methodUpper, headers, signal: controller.signal };
        if (encoded !== undefined) {
          if (encoded.contentType !== undefined) {
            headers.set("Content-Type", encoded.contentType);
          }
          init.body = encoded.payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < attempts) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${methodUpper} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < attempts) {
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
    throw new Error(`Request failed: ${methodUpper} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DisplayVideoClient(options)`. */
export function createClient(options: ClientOptions = {}): DisplayVideoClient {
  return new DisplayVideoClient(options);
}
