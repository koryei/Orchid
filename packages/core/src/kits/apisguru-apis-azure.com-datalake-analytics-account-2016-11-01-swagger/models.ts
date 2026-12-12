/**
 * Resource models of the Azure Data Lake Analytics account management API, as
 * declared by the 2016-11-01 OpenAPI document.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OData query options shared by the list operations. */
export interface ODataParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
}

/** The resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The resource model definition for a nested resource. */
export interface SubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Display information for a particular operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An available operation for Data Lake Analytics. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: string;
}

/** The list of available operations for Data Lake Analytics. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Basic account properties of a Data Lake Analytics account. */
export interface DataLakeAnalyticsAccountPropertiesBasic {
  readonly accountId?: string;
  readonly creationTime?: string;
  readonly endpoint?: string;
  readonly lastModifiedTime?: string;
  readonly provisioningState?: string;
  readonly state?: string;
}

/** Data Lake Store account information. */
export interface DataLakeStoreAccountInformation extends SubResource {
  readonly properties?: { readonly suffix?: string };
}

/** Azure Storage account information. */
export interface StorageAccountInformation extends SubResource {
  readonly properties?: { readonly suffix?: string };
}

/** Azure Storage blob container information. */
export interface StorageContainer extends SubResource {
  readonly properties?: { readonly lastModifiedTime?: string };
}

/** The compute policy properties. */
export interface ComputePolicyProperties {
  readonly objectId?: string;
  readonly objectType?: string;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly minPriorityPerJob?: number;
}

/** Data Lake Analytics compute policy information. */
export interface ComputePolicy extends SubResource {
  readonly properties?: ComputePolicyProperties;
}

/** The firewall rule properties. */
export interface FirewallRuleProperties {
  readonly startIpAddress?: string;
  readonly endIpAddress?: string;
}

/** Data Lake Analytics firewall rule information. */
export interface FirewallRule extends SubResource {
  readonly properties?: FirewallRuleProperties;
}

/** The account specific properties of a Data Lake Analytics account. */
export interface DataLakeAnalyticsAccountProperties extends DataLakeAnalyticsAccountPropertiesBasic {
  readonly computePolicies?: readonly ComputePolicy[];
  readonly currentTier?: string;
  readonly dataLakeStoreAccounts?: readonly DataLakeStoreAccountInformation[];
  readonly defaultDataLakeStoreAccount?: string;
  readonly firewallAllowAzureIps?: string;
  readonly firewallRules?: readonly FirewallRule[];
  readonly firewallState?: string;
  readonly maxDegreeOfParallelism?: number;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly maxJobCount?: number;
  readonly minPriorityPerJob?: number;
  readonly newTier?: string;
  readonly queryStoreRetention?: number;
  readonly storageAccounts?: readonly StorageAccountInformation[];
  readonly systemMaxDegreeOfParallelism?: number;
  readonly systemMaxJobCount?: number;
}

/** A Data Lake Analytics account object. */
export interface DataLakeAnalyticsAccount extends Resource {
  readonly properties?: DataLakeAnalyticsAccountProperties;
}

/** A Data Lake Analytics account object as returned by list operations. */
export interface DataLakeAnalyticsAccountBasic extends Resource {
  readonly properties?: DataLakeAnalyticsAccountPropertiesBasic;
}

/** Data Lake Analytics account list information. */
export interface DataLakeAnalyticsAccountListResult {
  readonly value?: readonly DataLakeAnalyticsAccountBasic[];
  readonly nextLink?: string;
}

/** Subscription-level properties and limits for Data Lake Analytics. */
export interface CapabilityInformation {
  readonly subscriptionId?: string;
  readonly state?: string;
  readonly maxAccountCount?: number;
  readonly accountCount?: number;
  readonly migrationState?: boolean;
}

/** Data Lake Analytics account name availability check parameters. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Data Lake Analytics account name availability result information. */
export interface NameAvailabilityInformation {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** The Data Lake Store account properties used when adding an account. */
export interface AddDataLakeStoreProperties {
  readonly suffix?: string;
}

/** The parameters used to add a new Data Lake Store account. */
export interface AddDataLakeStoreParameters {
  readonly properties?: AddDataLakeStoreProperties;
}

/** The Azure Storage account properties used when adding an account. */
export interface AddStorageAccountProperties {
  readonly accessKey: string;
  readonly suffix?: string;
}

/** The parameters used to add a new Azure Storage account. */
export interface AddStorageAccountParameters {
  readonly properties: AddStorageAccountProperties;
}

/** The Azure Storage account properties used when updating an account. */
export interface UpdateStorageAccountProperties {
  readonly accessKey?: string;
  readonly suffix?: string;
}

/** The parameters used to update an Azure Storage account. */
export interface UpdateStorageAccountParameters {
  readonly properties?: UpdateStorageAccountProperties;
}

/** The compute policy properties to use when creating a policy. */
export interface CreateOrUpdateComputePolicyProperties {
  readonly objectId: string;
  readonly objectType: "User" | "Group" | "ServicePrincipal";
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly minPriorityPerJob?: number;
}

/** The parameters used to create a new compute policy. */
export interface CreateOrUpdateComputePolicyParameters {
  readonly properties: CreateOrUpdateComputePolicyProperties;
}

/** The compute policy properties to use when updating a policy. */
export interface UpdateComputePolicyProperties {
  readonly objectId?: string;
  readonly objectType?: "User" | "Group" | "ServicePrincipal";
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly minPriorityPerJob?: number;
}

/** The parameters used to update a compute policy. */
export interface UpdateComputePolicyParameters {
  readonly properties?: UpdateComputePolicyProperties;
}

/** The firewall rule properties to use when creating a rule. */
export interface CreateOrUpdateFirewallRuleProperties {
  readonly startIpAddress: string;
  readonly endIpAddress: string;
}

/** The parameters used to create a new firewall rule. */
export interface CreateOrUpdateFirewallRuleParameters {
  readonly properties: CreateOrUpdateFirewallRuleProperties;
}

/** The firewall rule properties to use when updating a rule. */
export interface UpdateFirewallRuleProperties {
  readonly startIpAddress?: string;
  readonly endIpAddress?: string;
}

/** The parameters used to update a firewall rule. */
export interface UpdateFirewallRuleParameters {
  readonly properties?: UpdateFirewallRuleProperties;
}

/** The properties to use when creating a Data Lake Analytics account. */
export interface CreateDataLakeAnalyticsAccountProperties {
  readonly defaultDataLakeStoreAccount: string;
  readonly dataLakeStoreAccounts: readonly {
    readonly name: string;
    readonly properties?: AddDataLakeStoreProperties;
  }[];
  readonly computePolicies?: readonly {
    readonly name: string;
    readonly properties: CreateOrUpdateComputePolicyProperties;
  }[];
  readonly firewallRules?: readonly {
    readonly name: string;
    readonly properties: CreateOrUpdateFirewallRuleProperties;
  }[];
  readonly storageAccounts?: readonly { readonly name: string; readonly properties: AddStorageAccountProperties }[];
  readonly firewallAllowAzureIps?: "Enabled" | "Disabled";
  readonly firewallState?: "Enabled" | "Disabled";
  readonly maxDegreeOfParallelism?: number;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly maxJobCount?: number;
  readonly minPriorityPerJob?: number;
  readonly newTier?: string;
  readonly queryStoreRetention?: number;
}

/** The parameters to use for creating a Data Lake Analytics account. */
export interface CreateDataLakeAnalyticsAccountParameters {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties: CreateDataLakeAnalyticsAccountProperties;
}

/** The properties to update on an existing Data Lake Analytics account. */
export interface UpdateDataLakeAnalyticsAccountProperties {
  readonly computePolicies?: readonly { readonly name: string; readonly properties?: UpdateComputePolicyProperties }[];
  readonly dataLakeStoreAccounts?: readonly {
    readonly name: string;
    readonly properties?: AddDataLakeStoreProperties;
  }[];
  readonly firewallRules?: readonly { readonly name: string; readonly properties?: UpdateFirewallRuleProperties }[];
  readonly storageAccounts?: readonly {
    readonly name: string;
    readonly properties?: UpdateStorageAccountProperties;
  }[];
  readonly firewallAllowAzureIps?: "Enabled" | "Disabled";
  readonly firewallState?: "Enabled" | "Disabled";
  readonly maxDegreeOfParallelism?: number;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly maxJobCount?: number;
  readonly minPriorityPerJob?: number;
  readonly newTier?: string;
  readonly queryStoreRetention?: number;
}

/** The parameters that can be used to update an existing Data Lake Analytics account. */
export interface UpdateDataLakeAnalyticsAccountParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: UpdateDataLakeAnalyticsAccountProperties;
}

/** The list of compute policies in the account. */
export interface ComputePolicyListResult {
  readonly value?: readonly ComputePolicy[];
  readonly nextLink?: string;
}

/** Data Lake Analytics firewall rule list information. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
  readonly nextLink?: string;
}

/** Data Lake Store account list information. */
export interface DataLakeStoreAccountInformationListResult {
  readonly value?: readonly DataLakeStoreAccountInformation[];
  readonly nextLink?: string;
}

/** Azure Storage account list information. */
export interface StorageAccountInformationListResult {
  readonly value?: readonly StorageAccountInformation[];
  readonly nextLink?: string;
}

/** The list of blob containers associated with a storage account. */
export interface StorageContainerListResult {
  readonly value?: readonly StorageContainer[];
  readonly nextLink?: string;
}

/** SAS token information. */
export interface SasTokenInformation {
  readonly accessToken?: string;
}

/** The SAS response that contains the storage account, container and SAS token. */
export interface SasTokenInformationListResult {
  readonly value?: readonly SasTokenInformation[];
  readonly nextLink?: string;
}

/** Constructor options for the Data Lake Analytics client. */
export interface ClientOptions {
  /** API root, defaults to the management endpoint of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /**
   * Single-flight OAuth2 refresh callback. Invoked at most once for a burst of
   * concurrent `401` responses; the returned token replaces the current one.
   */
  refreshToken?: () => Promise<string>;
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
}
