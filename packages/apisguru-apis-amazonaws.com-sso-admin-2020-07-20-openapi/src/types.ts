/**
 * Type surface of the SSO Admin SDK: the AWS data model shapes that the
 * responses expose, the client configuration and the shared option bags.
 * Nothing here survives compilation, so the runtime bundle stays free of it.
 */
import type { JsonObject, RequestOptions } from "@factory/core/kits/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi/sso-admin";

/** ARN of an IAM Identity Center instance. */
export type InstanceArn = string;
/** ARN of a permission set. */
export type PermissionSetArn = string;
/** ARN of an AWS managed policy. */
export type ManagedPolicyArn = string;
/** ARN of a taggable resource. */
export type TaggableResourceArn = string;
/** Identifier of an AWS account (12 digits). */
export type AccountId = string;
/** Identifier of a principal inside IAM Identity Center. */
export type PrincipalId = string;
/** Opaque pagination token. */
export type Token = string;
/** Page size of a list operation (1-100). */
export type MaxResults = number;
/** UUID identifying an asynchronous request. */
export type UUId = string;
/** ISO-8601 duration string. */
export type Duration = string;
/** Relay state used during federation. */
export type RelayState = string;
/** Inline IAM policy document. */
export type PermissionSetPolicyDocument = string;
/** Entity type of an assignment principal. */
export type PrincipalType = "USER" | "GROUP";
/** Entity type of an assignment target. */
export type TargetType = "AWS_ACCOUNT";
/** Target type accepted by ProvisionPermissionSet. */
export type ProvisionTargetType = "AWS_ACCOUNT" | "ALL_PROVISIONED_ACCOUNTS";
/** Status of an asynchronous operation. */
export type StatusValues = "IN_PROGRESS" | "FAILED" | "SUCCEEDED";
/** Provisioning status filter. */
export type ProvisioningStatus =
  | "LATEST_PERMISSION_SET_PROVISIONED"
  | "LATEST_PERMISSION_SET_NOT_PROVISIONED";
/** Status of the ABAC configuration of an instance. */
export type InstanceAccessControlAttributeConfigurationStatus =
  | "ENABLED"
  | "CREATION_IN_PROGRESS"
  | "CREATION_FAILED";

/** Name and path of a customer managed policy. */
export interface CustomerManagedPolicyReference {
  Name: string;
  Path?: string;
}

/** Permissions boundary of a permission set. */
export interface PermissionsBoundary {
  CustomerManagedPolicyReference?: CustomerManagedPolicyReference;
  ManagedPolicyArn?: ManagedPolicyArn;
}

/** One key/value tag. */
export interface Tag {
  Key: string;
  Value: string;
}

export type TagList = Tag[];
export type TagKeyList = string[];

/** Value mapped onto one ABAC attribute. */
export interface AccessControlAttributeValue {
  Source: string[];
}

/** One ABAC attribute and its identity source mapping. */
export interface AccessControlAttribute {
  Key: string;
  Value: AccessControlAttributeValue;
}

/** ABAC configuration of an instance. */
export interface InstanceAccessControlAttributeConfiguration {
  AccessControlAttributes: AccessControlAttribute[];
}

/** Metadata about an IAM Identity Center instance. */
export interface InstanceMetadata {
  InstanceArn?: InstanceArn;
  IdentityStoreId?: string;
}

export type InstanceList = InstanceMetadata[];

/** An AWS managed policy attached to a permission set. */
export interface AttachedManagedPolicy {
  Name?: string;
  Arn?: ManagedPolicyArn;
}

/** A permission set and its metadata. */
export interface PermissionSet {
  Name?: string;
  PermissionSetArn?: PermissionSetArn;
  Description?: string;
  CreatedDate?: string;
  SessionDuration?: Duration;
  RelayState?: RelayState;
}

/** An assignment granting a principal access to an account. */
export interface AccountAssignment {
  AccountId?: AccountId;
  PermissionSetArn?: PermissionSetArn;
  PrincipalType?: PrincipalType;
  PrincipalId?: PrincipalId;
}

export type PermissionSetList = PermissionSetArn[];
export type CustomerManagedPolicyReferenceList = CustomerManagedPolicyReference[];

/** Status of an account assignment creation or deletion operation. */
export interface AccountAssignmentOperationStatus {
  Status?: StatusValues;
  RequestId?: UUId;
  FailureReason?: string;
  TargetId?: string;
  TargetType?: TargetType;
  PermissionSetArn?: PermissionSetArn;
  PrincipalType?: PrincipalType;
  PrincipalId?: PrincipalId;
  CreatedDate?: string;
}

/** Summary of an account assignment operation status. */
export interface AccountAssignmentOperationStatusMetadata {
  Status?: StatusValues;
  RequestId?: UUId;
  CreatedDate?: string;
}

export type AccountAssignmentOperationStatusList = AccountAssignmentOperationStatusMetadata[];

/** Status of a permission set provisioning operation. */
export interface PermissionSetProvisioningStatus {
  Status?: StatusValues;
  RequestId?: UUId;
  AccountId?: AccountId;
  PermissionSetArn?: PermissionSetArn;
  FailureReason?: string;
  CreatedDate?: string;
}

/** Summary of a permission set provisioning status. */
export interface PermissionSetProvisioningStatusMetadata {
  Status?: StatusValues;
  RequestId?: UUId;
  CreatedDate?: string;
}

export type PermissionSetProvisioningStatusList = PermissionSetProvisioningStatusMetadata[];

/** Configuration of the SSO Admin client. */
export interface SsoAdminClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  refreshAuth?: () => Promise<Record<string, string>>;
}

/** Input of any SDK method: known fields plus the free-form operation body. */
export interface SsoAdminInput extends JsonObject {
  InstanceArn?: InstanceArn;
  PermissionSetArn?: PermissionSetArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
}

/**
 * Response of any SDK method. Every field the service documents is optional
 * and typed; unknown members stay reachable through the index signature.
 */
export interface SsoAdminResponse extends JsonObject {
  NextToken?: Token;
  Instances?: InstanceList;
  PermissionSets?: PermissionSetList;
  PermissionSet?: PermissionSet;
  AccountAssignments?: AccountAssignment[];
  AccountIds?: AccountId[];
  AccountAssignmentCreationStatus?: AccountAssignmentOperationStatus;
  AccountAssignmentDeletionStatus?: AccountAssignmentOperationStatus;
  AccountAssignmentsCreationStatus?: AccountAssignmentOperationStatusList;
  AccountAssignmentsDeletionStatus?: AccountAssignmentOperationStatusList;
  AttachedManagedPolicies?: AttachedManagedPolicy[];
  CustomerManagedPolicyReferences?: CustomerManagedPolicyReferenceList;
  PermissionSetProvisioningStatus?: PermissionSetProvisioningStatus;
  PermissionSetsProvisioningStatus?: PermissionSetProvisioningStatusList;
  Tags?: TagList;
  InlinePolicy?: PermissionSetPolicyDocument;
  PermissionsBoundary?: PermissionsBoundary;
  Status?: InstanceAccessControlAttributeConfigurationStatus;
  StatusReason?: string;
  InstanceAccessControlAttributeConfiguration?: InstanceAccessControlAttributeConfiguration;
}

/** Per-call options accepted by every SDK method. */
export type SsoAdminRequestOptions = RequestOptions;
