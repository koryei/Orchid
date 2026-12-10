/**
 * Hand-written TypeScript types for the Google Workspace Reseller API (v1).
 *
 * Only interfaces and type aliases live here so the module erases completely
 * at build time and never contributes to the SDK bundle size.
 */

/** JSON template for a customer's postal address. */
export interface Address {
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  contactName?: string;
  countryCode?: string;
  kind?: string;
  locality?: string;
  organizationName?: string;
  postalCode?: string;
  region?: string;
}

/** Primary administrator of a TEAM customer. */
export interface PrimaryAdmin {
  primaryEmail?: string;
}

/** A resold customer account. */
export interface Customer {
  alternateEmail?: string;
  customerDomain?: string;
  customerDomainVerified?: boolean;
  customerId?: string;
  customerType?: "customerTypeUnspecified" | "domain" | "team" | (string & {});
  kind?: string;
  phoneNumber?: string;
  postalAddress?: Address;
  primaryAdmin?: PrimaryAdmin;
  resourceUiUrl?: string;
}

/** Number and limit of user seat licenses in a subscription. */
export interface Seats {
  kind?: string;
  licensedNumberOfSeats?: number;
  maximumNumberOfSeats?: number;
  numberOfSeats?: number;
}

/** Renewal settings for an annual commitment plan. */
export interface RenewalSettings {
  kind?: string;
  renewalType?: string;
}

/** Payload of the `changePlan` operation. */
export interface ChangePlanRequest {
  dealCode?: string;
  kind?: string;
  planName?: string;
  purchaseOrderId?: string;
  seats?: Seats;
}

/** Annual commitment interval bounds, in UNIX epoch milliseconds. */
export interface CommitmentInterval {
  endTime?: string;
  startTime?: string;
}

/** The subscription's payment plan. */
export interface SubscriptionPlan {
  commitmentInterval?: CommitmentInterval;
  isCommitmentPlan?: boolean;
  planName?: string;
}

/** Read-only transfer information for a subscription. */
export interface TransferInfo {
  currentLegacySkuId?: string;
  minimumTransferableSeats?: number;
  transferabilityExpirationTime?: string;
}

/** 30-day free trial state of a subscription. */
export interface TrialSettings {
  isInTrial?: boolean;
  trialEndTime?: string;
}

/** A subscription managing a customer's payment plan, SKU and licenses. */
export interface Subscription {
  billingMethod?: string;
  creationTime?: string;
  customerDomain?: string;
  customerId?: string;
  dealCode?: string;
  kind?: string;
  plan?: SubscriptionPlan;
  purchaseOrderId?: string;
  renewalSettings?: RenewalSettings;
  resourceUiUrl?: string;
  seats?: Seats;
  skuId?: string;
  skuName?: string;
  status?: string;
  subscriptionId?: string;
  suspensionReasons?: string[];
  transferInfo?: TransferInfo;
  trialSettings?: TrialSettings;
}

/** A page of subscriptions. */
export interface Subscriptions {
  kind?: string;
  nextPageToken?: string;
  subscriptions?: Subscription[];
}

/** Response of `resellernotify.getwatchdetails`. */
export interface ResellernotifyGetwatchdetailsResponse {
  serviceAccountEmailAddresses?: string[];
  topicName?: string;
}

/** Response of the `resellernotify` register/unregister operations. */
export interface ResellernotifyResource {
  topicName?: string;
}

/**
 * Query parameters shared by every Reseller API operation through the
 * path-level `parameters` list of the OpenAPI document.
 */
export interface GoogleStandardQueryParams {
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier for the caller, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media uploads (`raw`, `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media uploads (`media`, `multipart`). */
  uploadType?: string;
}
