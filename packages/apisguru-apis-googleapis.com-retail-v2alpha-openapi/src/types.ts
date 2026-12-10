/**
 * Structural types for the Vertex AI Search for Retail API (v2alpha).
 *
 * The API is schema-heavy, so resources are modelled as open objects with the
 * fields that matter for typing call sites, plus an index signature for the
 * remaining documented properties.
 */

/** A free-form JSON object as used by Google API request and response bodies. */
export type JsonObject = Record<string, unknown>;

/** A JSON request body accepted by the SDK. */
export type JsonBody = JsonObject | JsonObject[] | string;

/** Canonical error shape returned by Google APIs (`google.rpc.Status`). */
export interface RpcStatus {
  code?: number;
  message?: string;
  status?: string;
  details?: JsonObject[];
}

/** A long-running operation (`google.longrunning.Operation`). */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: RpcStatus;
}

/** An arbitrary HTTP body (`google.api.HttpBody`). */
export interface HttpBody {
  contentType?: string;
  data?: string;
  extensions?: JsonObject[];
}

/** Catalog level attribute config. */
export interface AttributesConfig {
  name?: string;
  attributeConfigLevel?: string;
  catalogAttributes?: Record<string, JsonObject>;
  [key: string]: unknown;
}

/** A catalog configuration. */
export interface Catalog {
  name?: string;
  displayName?: string;
  productLevelConfig?: JsonObject;
  merchantCenterLinkingConfig?: JsonObject;
  [key: string]: unknown;
}

/** A serving configuration. */
export interface ServingConfig {
  name?: string;
  displayName?: string;
  solutionType?: string;
  [key: string]: unknown;
}

/** A dynamic metadata rule attached to a serving config. */
export interface Control {
  name?: string;
  displayName?: string;
  solutionTypes?: string[];
  [key: string]: unknown;
}

/** A recommendation model. */
export interface Model {
  name?: string;
  displayName?: string;
  type?: string;
  trainingState?: string;
  servingState?: string;
  [key: string]: unknown;
}

/** A product captured for recommendation or search. */
export interface Product {
  name?: string;
  id?: string;
  title?: string;
  type?: string;
  categories?: string[];
  brands?: string[];
  [key: string]: unknown;
}

/** A user event sent to the Retail API. */
export interface UserEvent {
  eventType?: string;
  visitorId?: string;
  userInfo?: JsonObject;
  productDetails?: JsonObject[];
  [key: string]: unknown;
}

/** A link between a Merchant Center account and a branch. */
export interface MerchantCenterAccountLink {
  name?: string;
  id?: string;
  branchId?: string;
  merchantCenterAccountId?: string;
  state?: string;
  [key: string]: unknown;
}
