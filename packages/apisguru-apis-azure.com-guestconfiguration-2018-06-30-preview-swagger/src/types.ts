/**
 * TypeScript models for the Azure Guest Configuration API (2018-06-30-preview).
 *
 * Mirrors the `components.schemas` of
 * `specs/valid/apisguru-apis-azure.com-guestconfiguration-2018-06-30-preview-swagger.json`.
 */

/** Compliance status of a virtual machine for its assigned guest configuration. */
export type ComplianceStatus = "Compliant" | "NonCompliant" | "Pending";

/** Provisioning state of a guest configuration assignment. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "Created";

/** Kind of a guest configuration artifact. */
export type GuestConfigurationKind = "DSC";

/** Type of a report, `Consistency` or `Initial`. */
export type ReportOperationType = "Consistency" | "Initial";

/** Information about the configuration attached to an assignment. */
export interface ConfigurationInfo {
  readonly name?: string;
}

/** Represents a single configuration parameter. */
export interface ConfigurationParameter {
  readonly name?: string;
  readonly value?: string;
}

/** Configuration setting of the LCM (Local Configuration Manager). */
export interface ConfigurationSetting {
  readonly actionAfterReboot?: "ContinueConfiguration" | "StopConfiguration";
  readonly allowModuleOverwrite?: "True" | "False";
  readonly configurationMode?: "ApplyOnly" | "ApplyAndMonitor" | "ApplyAndAutoCorrect";
  readonly configurationModeFrequencyMins?: number;
  readonly rebootIfNeeded?: "True" | "False";
  readonly refreshFrequencyMins?: number;
}

/** Guest configuration artifact: a zip with DSC configuration and dependencies. */
export interface GuestConfigurationNavigation {
  readonly configurationParameter?: readonly ConfigurationParameter[];
  readonly configurationSetting?: ConfigurationSetting;
  readonly contentHash?: string;
  readonly contentUri?: string;
  readonly kind?: GuestConfigurationKind;
  readonly name?: string;
  readonly version?: string;
}

/** Guest configuration assignment properties. */
export interface GuestConfigurationAssignmentProperties {
  readonly assignmentHash?: string | null;
  readonly complianceStatus?: ComplianceStatus;
  readonly context?: string;
  readonly guestConfiguration?: GuestConfigurationNavigation;
  readonly lastComplianceStatusChecked?: string | null;
  readonly latestReportId?: string | null;
  readonly provisioningState?: ProvisioningState | null;
}

/** Association between a virtual machine and a guest configuration. */
export interface GuestConfigurationAssignment {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GuestConfigurationAssignmentProperties;
}

/** Response of the list guest configuration assignment operation. */
export interface GuestConfigurationAssignmentList {
  readonly value?: readonly GuestConfigurationAssignment[];
}

/** Information about the guest configuration assignment inside a report. */
export interface AssignmentInfo {
  readonly configuration?: ConfigurationInfo;
  readonly name?: string;
}

/** Compliance reason and code for a resource. */
export interface AssignmentReportResourceComplianceReason {
  readonly code?: string;
  readonly phrase?: string;
}

/** The guest configuration assignment resource. */
export interface AssignmentReportResource {
  readonly complianceStatus?: ComplianceStatus;
  readonly properties?: Record<string, unknown>;
  readonly reasons?: readonly AssignmentReportResourceComplianceReason[];
}

/** Details of a guest configuration assignment report. */
export interface AssignmentReportDetails {
  readonly complianceStatus?: ComplianceStatus;
  readonly endTime?: string;
  readonly jobId?: string;
  readonly operationType?: ReportOperationType;
  readonly resources?: readonly AssignmentReportResource[];
  readonly startTime?: string;
}

/** Information about the virtual machine a report belongs to. */
export interface VMInfo {
  readonly id?: string;
  readonly uuid?: string;
}

/** Report properties for a guest configuration assignment. */
export interface GuestConfigurationAssignmentReportProperties {
  readonly assignment?: AssignmentInfo;
  readonly complianceStatus?: ComplianceStatus;
  readonly details?: AssignmentReportDetails;
  readonly endTime?: string;
  readonly reportId?: string;
  readonly startTime?: string;
  readonly vm?: VMInfo;
}

/** Report for a guest configuration assignment. */
export interface GuestConfigurationAssignmentReport {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: GuestConfigurationAssignmentReportProperties;
}

/** List of guest configuration assignment reports. */
export interface GuestConfigurationAssignmentReportList {
  readonly value?: readonly GuestConfigurationAssignmentReport[];
}

/** Display metadata of a REST API operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Provider-specific operation properties. */
export interface OperationProperties {
  readonly statusCode?: string;
}

/** A GuestConfiguration REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly properties?: OperationProperties;
}

/** Response model for the list of operations. */
export interface OperationList {
  readonly value?: readonly Operation[];
}

/** Error response of an operation failure. */
export interface ErrorResponse {
  readonly message?: string;
}
