/**
 * Type declarations for the AdMob API v1, derived from
 * `specs/valid/apisguru-apis-googleapis.com-admob-v1-openapi.json`.
 *
 * All shapes are structural and dependency free so they can be re-used by the
 * SDK client, the MCP server and downstream consumers alike.
 */

/** Resource name of a publisher account, e.g. `accounts/pub-1234567890`. */
export type ResourceName = string;

/** How an app has been reviewed by AdMob. */
export type AppApprovalState = "APP_APPROVAL_STATE_UNSPECIFIED" | "ACTION_REQUIRED" | "IN_REVIEW" | "APPROVED";

/** Dimensions available to a mediation report. */
export type MediationDimension =
  | "DIMENSION_UNSPECIFIED"
  | "DATE"
  | "MONTH"
  | "WEEK"
  | "AD_SOURCE"
  | "AD_SOURCE_INSTANCE"
  | "AD_UNIT"
  | "APP"
  | "MEDIATION_GROUP"
  | "COUNTRY"
  | "FORMAT"
  | "PLATFORM"
  | "MOBILE_OS_VERSION"
  | "GMA_SDK_VERSION"
  | "APP_VERSION_NAME"
  | "SERVING_RESTRICTION";

/** Metrics available to a mediation report. */
export type MediationMetric =
  | "METRIC_UNSPECIFIED"
  | "AD_REQUESTS"
  | "CLICKS"
  | "ESTIMATED_EARNINGS"
  | "IMPRESSIONS"
  | "IMPRESSION_CTR"
  | "MATCHED_REQUESTS"
  | "MATCH_RATE"
  | "OBSERVED_ECPM";

/** Dimensions available to a network report. */
export type NetworkDimension =
  | "DIMENSION_UNSPECIFIED"
  | "DATE"
  | "MONTH"
  | "WEEK"
  | "AD_UNIT"
  | "APP"
  | "AD_TYPE"
  | "COUNTRY"
  | "FORMAT"
  | "PLATFORM"
  | "MOBILE_OS_VERSION"
  | "GMA_SDK_VERSION"
  | "APP_VERSION_NAME"
  | "SERVING_RESTRICTION";

/** Metrics available to a network report. */
export type NetworkMetric =
  | "METRIC_UNSPECIFIED"
  | "AD_REQUESTS"
  | "CLICKS"
  | "ESTIMATED_EARNINGS"
  | "IMPRESSIONS"
  | "IMPRESSION_CTR"
  | "IMPRESSION_RPM"
  | "MATCHED_REQUESTS"
  | "MATCH_RATE"
  | "SHOW_RATE";

/** Sort direction applied to a dimension or metric. */
export type SortOrder = "SORT_ORDER_UNSPECIFIED" | "ASCENDING" | "DESCENDING";

/** Warning categories emitted while generating a report. */
export type ReportWarningType =
  | "TYPE_UNSPECIFIED"
  | "DATA_BEFORE_ACCOUNT_TIMEZONE_CHANGE"
  | "DATA_DELAYED"
  | "OTHER"
  | "REPORT_CURRENCY_NOT_ACCOUNT_CURRENCY";

/** A publisher account with the metadata needed to query the API. */
export interface PublisherAccount {
  /** ISO 4217 currency code used for earning metrics. */
  currencyCode?: string;
  /** Resource name, `accounts/{publisher_id}`. */
  name?: ResourceName;
  /** Unique publisher identifier, e.g. `pub-1234567890`. */
  publisherId?: string;
  /** CLDR time zone identifier used when generating reports. */
  reportingTimeZone?: string;
}

/** Response of `admob.accounts.list`. */
export interface ListPublisherAccountsResponse {
  account?: PublisherAccount[];
  nextPageToken?: string;
}

/** An AdMob ad unit. */
export interface AdUnit {
  adFormat?: string;
  adTypes?: string[];
  adUnitId?: string;
  appId?: string;
  displayName?: string;
  name?: ResourceName;
}

/** Response of `admob.accounts.adUnits.list`. */
export interface ListAdUnitsResponse {
  adUnits?: AdUnit[];
  nextPageToken?: string;
}

/** App store metadata for a linked app. */
export interface AppLinkedAppInfo {
  appStoreId?: string;
  displayName?: string;
}

/** User supplied metadata for a manually registered app. */
export interface AppManualAppInfo {
  displayName?: string;
}

/** An AdMob app for a specific platform. */
export interface App {
  appApprovalState?: AppApprovalState;
  appId?: string;
  linkedAppInfo?: AppLinkedAppInfo;
  manualAppInfo?: AppManualAppInfo;
  name?: ResourceName;
  platform?: string;
}

/** Response of `admob.accounts.apps.list`. */
export interface ListAppsResponse {
  apps?: App[];
  nextPageToken?: string;
}

/** Whole or partial calendar date. */
export interface Date {
  day?: number;
  month?: number;
  year?: number;
}

/** Inclusive date range. */
export interface DateRange {
  endDate?: Date;
  startDate?: Date;
}

/** Localization settings for reports. */
export interface LocalizationSettings {
  currencyCode?: string;
  languageCode?: string;
}

/** A list of string values used by dimension filters. */
export interface StringList {
  values?: string[];
}

/** Dimension filter of a mediation report. */
export interface MediationReportSpecDimensionFilter {
  dimension?: MediationDimension;
  matchesAny?: StringList;
}

/** Sort condition of a mediation report. */
export interface MediationReportSpecSortCondition {
  dimension?: MediationDimension;
  metric?: MediationMetric;
  order?: SortOrder;
}

/** Specification of a mediation report. */
export interface MediationReportSpec {
  dateRange?: DateRange;
  dimensionFilters?: MediationReportSpecDimensionFilter[];
  dimensions?: MediationDimension[];
  localizationSettings?: LocalizationSettings;
  maxReportRows?: number;
  metrics?: MediationMetric[];
  sortConditions?: MediationReportSpecSortCondition[];
  timeZone?: string;
}

/** Dimension filter of a network report. */
export interface NetworkReportSpecDimensionFilter {
  dimension?: NetworkDimension;
  matchesAny?: StringList;
}

/** Sort condition of a network report. */
export interface NetworkReportSpecSortCondition {
  dimension?: NetworkDimension;
  metric?: NetworkMetric;
  order?: SortOrder;
}

/** Specification of a network report. */
export interface NetworkReportSpec {
  dateRange?: DateRange;
  dimensionFilters?: NetworkReportSpecDimensionFilter[];
  dimensions?: NetworkDimension[];
  localizationSettings?: LocalizationSettings;
  maxReportRows?: number;
  metrics?: NetworkMetric[];
  sortConditions?: NetworkReportSpecSortCondition[];
  timeZone?: string;
}

/** Request body of `admob.accounts.mediationReport.generate`. */
export interface GenerateMediationReportRequest {
  reportSpec?: MediationReportSpec;
}

/** Request body of `admob.accounts.networkReport.generate`. */
export interface GenerateNetworkReportRequest {
  reportSpec?: NetworkReportSpec;
}

/** Dimension value inside a report row. */
export interface ReportRowDimensionValue {
  displayLabel?: string;
  value?: string;
}

/** Metric value inside a report row. */
export interface ReportRowMetricValue {
  doubleValue?: number;
  integerValue?: string;
  microsValue?: string;
}

/** A single row of a generated report. */
export interface ReportRow {
  dimensionValues?: Record<string, ReportRowDimensionValue>;
  metricValues?: Record<string, ReportRowMetricValue>;
}

/** Header of a generated report. */
export interface ReportHeader {
  dateRange?: DateRange;
  localizationSettings?: LocalizationSettings;
  reportingTimeZone?: string;
}

/** Warning attached to a generated report. */
export interface ReportWarning {
  description?: string;
  type?: ReportWarningType;
}

/** Footer of a generated report. */
export interface ReportFooter {
  matchingRowCount?: string;
  warnings?: ReportWarning[];
}

/** Streaming response element of a mediation report. */
export interface GenerateMediationReportResponse {
  footer?: ReportFooter;
  header?: ReportHeader;
  row?: ReportRow;
}

/** Streaming response element of a network report. */
export interface GenerateNetworkReportResponse {
  footer?: ReportFooter;
  header?: ReportHeader;
  row?: ReportRow;
}
