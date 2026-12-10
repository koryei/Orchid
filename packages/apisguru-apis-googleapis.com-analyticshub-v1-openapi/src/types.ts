/**
 * Hand-written TypeScript models for the Google Analytics Hub API v1.
 * Only the fields this SDK surfaces are modelled; every interface is open
 * (`[key: string]: unknown` via {@link JsonObject}) so server additions never
 * break consumers.
 */

/** An arbitrary JSON object as returned by the API. */
export type JsonObject = Record<string, unknown>;

/** A long-running operation envelope. */
export interface Operation {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** A google.rpc.Status error payload. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  etag?: string;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
}

/** Associates principals with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** A CEL condition attached to a binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** Logging configuration for one permission type. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
}

/** A data exchange container. */
export interface DataExchange {
  name?: string;
  displayName?: string;
  description?: string;
  documentation?: string;
  primaryContact?: string;
  icon?: string;
  listingCount?: number;
  sharingEnvironmentConfig?: SharingEnvironmentConfig;
}

/** Sharing environment behaviour model for a data exchange. */
export interface SharingEnvironmentConfig {
  dcrExchangeConfig?: DcrExchangeConfig;
  defaultExchangeConfig?: JsonObject;
}

/** Data Clean Room exchange settings. */
export interface DcrExchangeConfig {
  singleLinkedDatasetPerCleanroom?: boolean;
  singleSelectedResourceSharingRestriction?: boolean;
}

/** A published listing inside a data exchange. */
export interface Listing {
  name?: string;
  displayName?: string;
  description?: string;
  documentation?: string;
  primaryContact?: string;
  requestAccess?: string;
  icon?: string;
  categories?: string[];
  state?: string;
  bigqueryDataset?: BigQueryDatasetSource;
  dataProvider?: DataProvider;
  publisher?: Publisher;
  restrictedExportConfig?: RestrictedExportConfig;
}

/** A reference to a shared BigQuery dataset. */
export interface BigQueryDatasetSource {
  dataset?: string;
}

/** Details of the data provider. */
export interface DataProvider {
  name?: string;
  primaryContact?: string;
}

/** Details of the listing publisher. */
export interface Publisher {
  name?: string;
  primaryContact?: string;
}

/** Restricted export configuration for the linked dataset. */
export interface RestrictedExportConfig {
  enabled?: boolean;
  restrictDirectTableAccess?: boolean;
  restrictQueryResult?: boolean;
}

/** A subscriber's access to published data. */
export interface Subscription {
  name?: string;
  creationTime?: string;
  lastModifyTime?: string;
  organizationId?: string;
  organizationDisplayName?: string;
  subscriberContact?: string;
  state?: string;
  listing?: string;
  dataExchange?: string;
  linkedDatasetMap?: Record<string, LinkedResource>;
}

/** A resource linked by a subscription. */
export interface LinkedResource {
  linkedDataset?: string;
}

/** Destination BigQuery dataset for a subscription. */
export interface DestinationDataset {
  datasetReference?: DestinationDatasetReference;
  friendlyName?: string;
  description?: string;
  location?: string;
  labels?: Record<string, string>;
}

/** Identifies a destination BigQuery dataset. */
export interface DestinationDatasetReference {
  projectId?: string;
  datasetId?: string;
}

/** Response for a data exchange listing query. */
export interface ListDataExchangesResponse {
  dataExchanges?: DataExchange[];
  nextPageToken?: string;
}

/** Response for an organisation-scoped data exchange query. */
export interface ListOrgDataExchangesResponse {
  dataExchanges?: DataExchange[];
  nextPageToken?: string;
}

/** Response for a listing query. */
export interface ListListingsResponse {
  listings?: Listing[];
  nextPageToken?: string;
}

/** Response for a subscription query. */
export interface ListSubscriptionsResponse {
  subscriptions?: Subscription[];
  nextPageToken?: string;
}

/** Response for a shared-resource subscription query. */
export interface ListSharedResourceSubscriptionsResponse {
  sharedResourceSubscriptions?: Subscription[];
  nextPageToken?: string;
}

/** Request body for refreshing a subscription. */
export interface RefreshSubscriptionRequest {
  [key: string]: unknown;
}

/** Response of a subscription refresh. */
export interface RefreshSubscriptionResponse {
  subscription?: Subscription;
}

/** Request body for revoking a subscription. */
export interface RevokeSubscriptionRequest {
  [key: string]: unknown;
}

/** Response of a subscription revoke. */
export interface RevokeSubscriptionResponse {
  [key: string]: unknown;
}

/** Request body for subscribing to a listing. */
export interface SubscribeListingRequest {
  destinationDataset?: DestinationDataset;
}

/** Response of a listing subscription. */
export interface SubscribeListingResponse {
  subscription?: Subscription;
}

/** Request body for `getIamPolicy`. */
export interface GetIamPolicyRequest {
  options?: GetPolicyOptions;
}

/** Options accepted by `getIamPolicy`. */
export interface GetPolicyOptions {
  requestedPolicyVersion?: number;
}

/** Request body for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}
