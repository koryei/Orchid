import type { JsonValue, PayrollEnvelope, ValidationError } from "./types";

/** Employee status values. */
export type EmployeeStatus = "ACTIVE" | "TERMINATED";

/** Australian state abbreviations. */
export type State = "ACT" | "NSW" | "NT" | "QLD" | "SA" | "TAS" | "VIC" | "WA";

/** Home address of an employee. */
export interface HomeAddress {
  readonly AddressLine1: string;
  readonly AddressLine2?: string;
  readonly City?: string;
  readonly Region?: State;
  readonly PostalCode?: string;
  readonly Country?: string;
}

/** Bank account of an employee. */
export interface BankAccount {
  readonly AccountName?: string;
  readonly AccountNumber?: string;
  readonly BSB?: string;
  readonly Amount?: number;
  readonly Remainder?: boolean;
  readonly StatementText?: string;
}

/** Superannuation membership of an employee. */
export interface SuperMembership {
  readonly SuperFundID: string;
  readonly EmployeeNumber: string;
  readonly SuperMembershipID?: string;
}

/** Leave balance of an employee. */
export interface LeaveBalance {
  readonly LeaveName?: string;
  readonly LeaveTypeID?: string;
  readonly NumberOfUnits?: number;
  readonly TypeOfUnits?: string;
}

/** A payroll employee. */
export interface Employee {
  readonly EmployeeID?: string;
  readonly Title?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly MiddleNames?: string;
  readonly DateOfBirth?: string;
  readonly Gender?: "N" | "M" | "F" | "I";
  readonly Email?: string;
  readonly Phone?: string;
  readonly Mobile?: string;
  readonly StartDate?: string;
  readonly TerminationDate?: string;
  readonly Status?: EmployeeStatus;
  readonly HomeAddress?: HomeAddress;
  readonly BankAccounts?: readonly BankAccount[];
  readonly SuperMemberships?: readonly SuperMembership[];
  readonly LeaveBalances?: readonly LeaveBalance[];
  readonly JobTitle?: string;
  readonly Classification?: string;
  readonly EmployeeGroupName?: string;
  readonly OrdinaryEarningsRateID?: string;
  readonly PayrollCalendarID?: string;
  readonly IsAuthorisedToApproveLeave?: boolean;
  readonly IsAuthorisedToApproveTimesheets?: boolean;
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /Employees`, `POST /Employees` and `GET /Employees/{EmployeeID}` response. */
export interface Employees extends PayrollEnvelope {
  readonly Employees?: readonly Employee[];
}

/** Leave application status values. */
export type LeavePeriodStatus = "SCHEDULED" | "PROCESSED";

/** One period covered by a leave application. */
export interface LeavePeriod {
  readonly PayPeriodStartDate?: string;
  readonly PayPeriodEndDate?: string;
  readonly LeavePeriodStatus?: LeavePeriodStatus;
  readonly NumberOfUnits?: number;
}

/** A leave application. */
export interface LeaveApplication {
  readonly LeaveApplicationID?: string;
  readonly EmployeeID?: string;
  readonly LeaveTypeID?: string;
  readonly Title?: string;
  readonly Description?: string;
  readonly StartDate?: string;
  readonly EndDate?: string;
  readonly LeavePeriods?: readonly LeavePeriod[];
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /LeaveApplications` and `POST /LeaveApplications` response. */
export interface LeaveApplications extends PayrollEnvelope {
  readonly LeaveApplications?: readonly LeaveApplication[];
}

/** A pay item collection. */
export interface PayItem {
  readonly EarningsRates?: readonly Record<string, JsonValue>[];
  readonly DeductionTypes?: readonly Record<string, JsonValue>[];
  readonly ReimbursementTypes?: readonly Record<string, JsonValue>[];
  readonly LeaveTypes?: readonly Record<string, JsonValue>[];
}

/** `GET /PayItems` and `POST /PayItems` response. */
export interface PayItems extends PayrollEnvelope {
  readonly PayItems?: PayItem;
}

/** Pay run status values. */
export type PayRunStatus = "DRAFT" | "POSTED";

/** A payslip summary nested inside a pay run. */
export interface PayslipSummary {
  readonly EmployeeID?: string;
  readonly PayslipID?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly EmployeeGroup?: string;
  readonly Wages?: number;
  readonly Deductions?: number;
  readonly Tax?: number;
  readonly Super?: number;
  readonly Reimbursements?: number;
  readonly NetPay?: number;
  readonly UpdatedDateUTC?: string;
}

/** A pay run. */
export interface PayRun {
  readonly PayRunID?: string;
  readonly PayrollCalendarID: string;
  readonly PayRunPeriodStartDate?: string;
  readonly PayRunPeriodEndDate?: string;
  readonly PaymentDate?: string;
  readonly PayRunStatus?: PayRunStatus;
  readonly PayslipMessage?: string;
  readonly Wages?: number;
  readonly Deductions?: number;
  readonly Tax?: number;
  readonly Super?: number;
  readonly Reimbursement?: number;
  readonly NetPay?: number;
  readonly Payslips?: readonly PayslipSummary[];
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /PayRuns` and `POST /PayRuns` response. */
export interface PayRuns extends PayrollEnvelope {
  readonly PayRuns?: readonly PayRun[];
}

/** Payroll calendar recurrence values. */
export type CalendarType =
  | "WEEKLY"
  | "FORTNIGHTLY"
  | "FOURWEEKLY"
  | "MONTHLY"
  | "TWICEMONTHLY"
  | "QUARTERLY";

/** A payroll calendar. */
export interface PayrollCalendar {
  readonly PayrollCalendarID?: string;
  readonly Name?: string;
  readonly CalendarType?: CalendarType;
  readonly StartDate?: string;
  readonly PaymentDate?: string;
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /PayrollCalendars` and `POST /PayrollCalendars` response. */
export interface PayrollCalendars extends PayrollEnvelope {
  readonly PayrollCalendars?: readonly PayrollCalendar[];
}

/** A payslip detail object. */
export interface Payslip {
  readonly PayslipID?: string;
  readonly EmployeeID?: string;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly Wages?: number;
  readonly Deductions?: number;
  readonly Reimbursements?: number;
  readonly Tax?: number;
  readonly Super?: number;
  readonly NetPay?: number;
  readonly EarningsLines?: readonly Record<string, JsonValue>[];
  readonly LeaveEarningsLines?: readonly Record<string, JsonValue>[];
  readonly TimesheetEarningsLines?: readonly Record<string, JsonValue>[];
  readonly DeductionLines?: readonly Record<string, JsonValue>[];
  readonly LeaveAccrualLines?: readonly Record<string, JsonValue>[];
  readonly ReimbursementLines?: readonly Record<string, JsonValue>[];
  readonly SuperannuationLines?: readonly Record<string, JsonValue>[];
  readonly TaxLines?: readonly Record<string, JsonValue>[];
  readonly UpdatedDateUTC?: string;
}

/** `GET /Payslip/{PayslipID}` response envelope. */
export interface PayslipObject extends PayrollEnvelope {
  readonly Payslip?: Payslip;
}

/** Line collections accepted by `POST /Payslip/{PayslipID}`. */
export interface PayslipLines {
  readonly EarningsLines?: readonly Record<string, JsonValue>[];
  readonly TimesheetEarningsLines?: readonly Record<string, JsonValue>[];
  readonly LeaveEarningsLines?: readonly Record<string, JsonValue>[];
  readonly DeductionLines?: readonly Record<string, JsonValue>[];
  readonly LeaveAccrualLines?: readonly Record<string, JsonValue>[];
  readonly ReimbursementLines?: readonly Record<string, JsonValue>[];
  readonly SuperannuationLines?: readonly Record<string, JsonValue>[];
  readonly TaxLines?: readonly Record<string, JsonValue>[];
}

/** `POST /Payslip/{PayslipID}` response envelope. */
export interface Payslips extends PayrollEnvelope {
  readonly Payslips?: readonly Payslip[];
}

/** A payroll account reference. */
export interface Account {
  readonly AccountID?: string;
  readonly Type?: string;
  readonly Code?: string;
  readonly Name?: string;
}

/** Tracking categories configured for payroll. */
export interface TrackingCategories {
  readonly EmployeeGroups?: {
    readonly TrackingCategoryID?: string;
    readonly TrackingCategoryName?: string;
  };
  readonly TimesheetCategories?: {
    readonly TrackingCategoryID?: string;
    readonly TrackingCategoryName?: string;
  };
}

/** Payroll settings for the organisation. */
export interface Settings {
  readonly Accounts?: readonly Account[];
  readonly TrackingCategories?: TrackingCategories;
  readonly DaysInPayrollYear?: number;
}

/** `GET /Settings` response envelope. */
export interface SettingsObject extends PayrollEnvelope {
  readonly Settings?: Settings;
}

/** A regulated superannuation product. */
export interface SuperFundProduct {
  readonly USI?: string;
  readonly ABN?: string;
  readonly SPIN?: string;
  readonly ProductName?: string;
}

/** `GET /SuperfundProducts` response envelope. */
export interface SuperFundProducts extends PayrollEnvelope {
  readonly SuperFundProducts?: readonly SuperFundProduct[];
}

/** Super fund type values. */
export type SuperFundType = "REGULATED" | "SMSF";

/** A superannuation fund. */
export interface SuperFund {
  readonly SuperFundID?: string;
  readonly Type: SuperFundType;
  readonly Name?: string;
  readonly ABN?: string;
  readonly USI?: string;
  readonly SPIN?: string;
  readonly BSB?: string;
  readonly AccountNumber?: string;
  readonly AccountName?: string;
  readonly EmployerNumber?: string;
  readonly ElectronicServiceAddress?: string;
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /Superfunds` and `POST /Superfunds` response envelope. */
export interface SuperFunds extends PayrollEnvelope {
  readonly SuperFunds?: readonly SuperFund[];
}

/** Timesheet status values. */
export type TimesheetStatus = "DRAFT" | "PROCESSED" | "APPROVED" | "REJECTED" | "REQUESTED";

/** One timesheet line. */
export interface TimesheetLine {
  readonly EarningsRateID?: string;
  readonly TrackingItemID?: string;
  readonly NumberOfUnits?: readonly number[];
  readonly UpdatedDateUTC?: string;
}

/** A payroll timesheet. */
export interface Timesheet {
  readonly TimesheetID?: string;
  readonly EmployeeID: string;
  readonly StartDate: string;
  readonly EndDate: string;
  readonly Status?: TimesheetStatus;
  readonly Hours?: number;
  readonly TimesheetLines?: readonly TimesheetLine[];
  readonly UpdatedDateUTC?: string;
  readonly ValidationErrors?: readonly ValidationError[];
}

/** `GET /Timesheets` and `POST /Timesheets` response envelope. */
export interface Timesheets extends PayrollEnvelope {
  readonly Timesheets?: readonly Timesheet[];
}

/** `GET /Timesheets/{TimesheetID}` response envelope. */
export interface TimesheetObject extends PayrollEnvelope {
  readonly Timesheet?: Timesheet;
}
