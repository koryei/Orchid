/**
 * Data models of the Azure Cost Management API (`2018-08-01-preview`).
 *
 * Every interface mirrors a schema of the OpenAPI document; all fields are
 * optional because the service may omit read-only members.
 */

/** Common Azure resource envelope. */
export interface Resource {
  /** Resource id. */
  id?: string;
  /** Resource name. */
  name?: string;
  /** Resource type. */
  type?: string;
  /** Resource tags. */
  tags?: Record<string, string>;
}

/** The details of an error. */
export interface ErrorBase {
  /** A machine readable error code. */
  code?: string;
  /** A human readable error message. */
  message?: string;
  /** Indicates which property in the request is responsible for the error. */
  target?: string;
}

/** The details of an error, with a nested detail list. */
export interface ErrorDetails extends ErrorBase {
  /** Error details. */
  details?: ErrorBase[];
}

/** Error response returned when the service cannot process the request. */
export interface ErrorResponse {
  error?: ErrorDetails;
}

/** The definition (rule) of an alert. */
export interface AlertDefinition {
  /** Category of the alert: `Cost`, `Usage` or `Billing`. */
  category?: string;
  /** Criteria of the alert: `CostThresholdExceeded`, `UsageThresholdExceeded` or `CreditThresholdReached`. */
  criteria?: string;
  /** The type of cost-entity the alert is defined on: `Budget`, `Invoice` or `Credit`. */
  type?: string;
}

/** The properties of an alert. */
export interface AlertProperties {
  /** The time when the alert was closed (resolved / overridden). */
  closeTime?: string;
  /** The id of the creating cost-entity (budget, invoice, credit). */
  costEntityId?: string;
  /** The time when the alert was created. */
  creationTime?: string;
  definition?: AlertDefinition;
  /** Description of the alert. */
  description?: string;
  /** Specific details of the alert - key/value dictionary. */
  details?: Record<string, string>;
  /** The time when the alert was last modified. */
  modificationTime?: string;
  /** The username who modified the alert. */
  modificationUsername?: string;
  /** The scope of the alert. */
  scope?: string;
  /** The source of the alert: `Preset` or `User`. */
  source?: string;
  /** The current status: `Active`, `Overridden`, `Resolved` or `Dismissed`. */
  status?: string;
  /** The time when the alert status was modified. */
  statusModificationTime?: string;
}

/** An alert raised by a cost-entity. */
export interface Alert {
  id?: string;
  name?: string;
  type?: string;
  properties?: AlertProperties;
}

/** Result of listing alerts. */
export interface AlertListResult {
  /** The list of alerts. */
  value?: Alert[];
  /** The URI to fetch the next page of alerts. */
  nextLink?: string;
}

/** A column of a query result. */
export interface QueryColumn {
  name?: string;
  type?: string;
}

/** Properties of a usage query result. */
export interface QueryProperties {
  /** Array of columns. */
  columns?: QueryColumn[];
  /** Array of row values, each row aligned with {@link QueryProperties.columns}. */
  rows?: Array<Array<unknown>>;
  nextLink?: string;
}

/** One page of usage data. */
export interface Query extends Resource {
  properties?: QueryProperties;
}

/** Result of a usage query. */
export interface QueryResult {
  /** The list of usage data. */
  value?: Query[];
}

/** Properties of a dimension. */
export interface DimensionProperties {
  category?: string;
  data?: string[];
  nextLink?: string;
  total?: number;
  usageEnd?: string;
  usageStart?: string;
}

/** One dimension of a scope. */
export interface Dimension extends Resource {
  properties?: DimensionProperties;
}

/** Result of listing dimensions. */
export interface DimensionsListResult {
  /** The list of dimensions. */
  value?: Dimension[];
}

/** Aggregation expression used in a report. */
export interface ReportAggregation {
  /** The name of the column to aggregate. */
  name?: string;
  /** The aggregation function: `Sum`. */
  function?: string;
}

/** Dataset configuration of a report. */
export interface ReportDatasetConfiguration {
  /** Column names included in the report. */
  columns?: string[];
}

/** Comparison expression used in a report filter. */
export interface ReportComparisonExpression {
  /** The name of the column to compare. */
  name?: string;
  /** The comparison operator: `In`. */
  operator?: string;
  /** Values used for the comparison. */
  values?: string[];
}

/** Recursive filter expression of a report. */
export interface ReportFilter {
  /** Logical `AND` over at least two filters. */
  and?: ReportFilter[];
  /** Logical `OR` over at least two filters. */
  or?: ReportFilter[];
  /** Logical negation. */
  not?: ReportFilter;
  dimension?: ReportComparisonExpression;
  tag?: ReportComparisonExpression;
}

/** Group-by expression of a report. */
export interface ReportGrouping {
  /** The type of the grouping column: `Tag` or `Dimension`. */
  type?: string;
  /** The name of the column to group. */
  name?: string;
}

/** Dataset of a report. */
export interface ReportDataset {
  /** Aggregations keyed by output column alias. */
  aggregation?: Record<string, ReportAggregation>;
  configuration?: ReportDatasetConfiguration;
  filter?: ReportFilter;
  /** `Daily` or `Hourly`. */
  granularity?: string;
  /** Group-by expressions (at most two). */
  grouping?: ReportGrouping[];
}

/** Start and end date used when pulling report data. */
export interface ReportTimePeriod {
  /** The start date to pull data from. */
  from?: string;
  /** The end date to pull data to. */
  to?: string;
}

/** The definition of a report or usage query. */
export interface ReportDefinition {
  /** The type of the report: `Usage`. */
  type?: string;
  /** `WeekToDate`, `MonthToDate` or `Custom`. */
  timeframe?: string;
  timePeriod?: ReportTimePeriod;
  dataset?: ReportDataset;
}

/** Destination of a delivered report. */
export interface ReportDeliveryDestination {
  /** The resource id of the storage account. */
  resourceId?: string;
  /** The name of the container. */
  container?: string;
  /** The name of the directory. */
  rootFolderPath?: string;
}

/** Delivery information of a report. */
export interface ReportDeliveryInfo {
  destination?: ReportDeliveryDestination;
}

/** Recurrence period of a report schedule. */
export interface ReportRecurrencePeriod {
  from?: string;
  to?: string;
}

/** Schedule associated with a report. */
export interface ReportSchedule {
  /** `Daily`, `Weekly`, `Monthly` or `Annually`. */
  recurrence?: string;
  recurrencePeriod?: ReportRecurrencePeriod;
  /** `Active` or `Inactive`. */
  status?: string;
}

/** Properties shared by reports and report executions. */
export interface CommonReportProperties {
  definition?: ReportDefinition;
  deliveryInfo?: ReportDeliveryInfo;
  /** The format of the delivered report: `Csv`. */
  format?: string;
}

/** Properties of a stored report. */
export interface ReportProperties extends CommonReportProperties {
  schedule?: ReportSchedule;
}

/** A stored report resource. */
export interface Report extends Resource {
  properties?: ReportProperties;
}

/** Result of listing reports. */
export interface ReportListResult {
  value?: Report[];
}

/** Properties of a report execution. */
export interface ReportExecutionProperties {
  /** `OnDemand` or `Scheduled`. */
  executionType?: string;
  /** The name of the file the report was written to. */
  fileName?: string;
  /** The time when the execution finished. */
  processingEndTime?: string;
  /** The time when the execution was picked up. */
  processingStartTime?: string;
  reportSettings?: CommonReportProperties;
  /** The status of the execution. */
  status?: string;
  /** The identifier of the entity that executed the report. */
  submittedBy?: string;
  /** The time when the execution was queued. */
  submittedTime?: string;
}

/** A report execution. */
export interface ReportExecution extends Resource {
  properties?: ReportExecutionProperties;
}

/** Result of listing the execution history of a report. */
export interface ReportExecutionListResult {
  value?: ReportExecution[];
}

/** Display information of an operation. */
export interface OperationDisplay {
  /** Service provider: `Microsoft.CostManagement`. */
  provider?: string;
  /** Resource on which the operation is performed. */
  resource?: string;
  /** Operation type: read, write, delete, etc. */
  operation?: string;
}

/** A Cost Management REST API operation. */
export interface Operation {
  /** Operation name: `{provider}/{resource}/{operation}`. */
  name?: string;
  display?: OperationDisplay;
}

/** Result of listing Cost Management operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Details of an error encountered on the last collection attempt. */
export interface ConnectorCollectionErrorInfo {
  /** Short error message. */
  errorCode?: string;
  /** Detailed error message. */
  errorMessage?: string;
  /** Time the error started occurring. */
  errorStartTime?: string;
}

/** Collection and ingestion information of a connector. */
export interface ConnectorCollectionInfo {
  error?: ConnectorCollectionErrorInfo;
  /** Last time the data acquisition process completed. */
  lastRun?: string;
  /** Last time the external data was updated into Azure. */
  lastUpdated?: string;
  /** Source timestamp of the external data currently available in Azure. */
  sourceLastUpdated?: string;
}

/** Properties of a connector. */
export interface ConnectorProperties {
  collection?: ConnectorCollectionInfo;
  /** Connector definition creation datetime. */
  createdOn?: string;
  /** Credentials authentication key (e.g. AWS ARN). */
  credentialsKey?: string;
  /** Credentials secret (e.g. AWS ExternalId). */
  credentialsSecret?: string;
  /** Connector display name. */
  displayName?: string;
  /** Connector last modified datetime. */
  modifiedOn?: string;
  /** Connector provider account id determined from credentials. */
  providerAccountId?: string;
  /** Identifying source report. */
  reportId?: string;
  /** Connector status: `active`, `error` or `suspended`. */
  status?: string;
}

/** The connector model definition. */
export interface ConnectorDefinition extends Resource {
  /** Connector kind (e.g. `aws`). */
  kind?: string;
  /** Connector location. */
  location?: string;
  properties?: ConnectorProperties;
}

/** Result of listing connector definitions. */
export interface ConnectorDefinitionListResult {
  value?: ConnectorDefinition[];
}
