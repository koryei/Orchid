/**
 * Domain vocabulary of the AWS Inspector2 API (2020-06-08).
 *
 * These are the shapes named by the OpenAPI document: identifiers, enums,
 * filter criteria, resources and aggregation payloads. They are type-only
 * declarations, so they cost nothing in the bundle.
 */

/** Free-form JSON object used for payloads the API leaves open-ended. */
export interface JsonObject {
  [key: string]: unknown;
}

/** 12-digit Amazon Web Services account ID. */
export type AccountId = string;
/** Amazon resource number (ARN) of a finding. */
export type FindingArn = string;
/** Amazon resource number (ARN) of an arbitrary resource. */
export type ResourceArn = string;
/** Amazon resource number (ARN) of a filter. */
export type FilterArn = string;
/** Unique identifier `[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}`. */
export type ReportId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Which resource types Amazon Inspector scans. */
export type ResourceScanType = "EC2" | "ECR" | "LAMBDA" | "LAMBDA_CODE";
/** Resource type an encryption key encrypts. */
export type EncryptionKeyResourceType =
  | "AWS_EC2_INSTANCE"
  | "AWS_ECR_CONTAINER_IMAGE"
  | "AWS_ECR_REPOSITORY"
  | "AWS_LAMBDA_FUNCTION";
/** Scan type an encryption key encrypts. */
export type ScanType = "NETWORK" | "PACKAGE" | "CODE";
/** Action applied to findings that match a filter. */
export type FilterAction = "NONE" | "SUPPRESS";
/** Status of an Amazon Inspector account or resource scan. */
export type Status = "ENABLING" | "ENABLED" | "DISABLING" | "DISABLED" | "SUSPENDING" | "SUSPENDED";
/** Severity of a finding. */
export type Severity = "INFORMATIONAL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNTRIAGED";
/** Sort direction. */
export type SortOrder = "ASC" | "DESC";
/** Format of an exported findings report. */
export type ReportFormat = "CSV" | "JSON";
/** Format of an exported software bill of materials report. */
export type SbomReportFormat = "CYCLONEDX_1_4" | "SPDX_2_3";

/** Comparison operator for a string filter. */
export type StringComparison = "EQUALS" | "PREFIX" | "NOT_EQUALS";
/** Comparison operator for a coverage string filter. */
export type CoverageStringComparison = "EQUALS" | "NOT_EQUALS";
/** Comparison operator for a coverage map filter. */
export type CoverageMapComparison = "EQUALS";

/** Grouping key for coverage statistics. */
export type GroupKey =
  | "SCAN_STATUS_CODE"
  | "SCAN_STATUS_REASON"
  | "ACCOUNT_ID"
  | "RESOURCE_TYPE"
  | "ECR_REPOSITORY_NAME";

/** One string filter clause. */
export interface StringFilter {
  comparison: StringComparison;
  value: string;
}

/** One date range filter clause. */
export interface DateFilter {
  startInclusive?: Timestamp;
  endInclusive?: Timestamp;
}

/** One numeric filter clause. */
export interface NumberFilter {
  upperInclusive?: number;
  lowerInclusive?: number;
}

/** One port range filter clause. */
export interface PortRangeFilter {
  beginInclusive?: number;
  endInclusive?: number;
}

/** One map (tag) filter clause. */
export interface MapFilter {
  comparison: "EQUALS";
  key?: string;
  value?: string;
}

/** One package filter clause. */
export interface PackageFilter {
  architecture?: StringFilter;
  epoch?: NumberFilter;
  name?: StringFilter;
  release?: StringFilter;
  sourceLambdaLayerArn?: StringFilter;
  sourceLayerHash?: StringFilter;
  version?: StringFilter;
}

/** Coverage string filter clause. */
export interface CoverageStringFilter {
  comparison: CoverageStringComparison;
  value: string;
}

/** Coverage map filter clause. */
export interface CoverageMapFilter {
  comparison: CoverageMapComparison;
  key: string;
  value?: string;
}

/** Coverage date range filter clause. */
export interface CoverageDateFilter {
  startInclusive?: Timestamp;
  endInclusive?: Timestamp;
}

/** Resource string filter clause. */
export interface ResourceStringFilter {
  comparison: StringComparison;
  value: string;
}

/** Resource map filter clause. */
export interface ResourceMapFilter {
  comparison: "EQUALS";
  key?: string;
  value?: string;
}
