/**
 * Models, enums and identifiers of the AWS Resource Access Manager (RAM) API,
 * version 2018-01-04.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Unique, case-sensitive idempotency key. */
export type ClientToken = string;
/** Maximum page size, 1 to 500. */
export type MaxResults = number;

/** Owner of a resource share, relative to the caller. */
export type ResourceOwner = "SELF" | "OTHER-ACCOUNTS";
/** Lifecycle status of a resource share. */
export type ResourceShareStatus = "PENDING" | "ACTIVE" | "FAILED" | "DELETING" | "DELETED";
/** Lifecycle status of a principal or resource association. */
export type ResourceShareAssociationStatus =
  | "ASSOCIATING"
  | "ASSOCIATED"
  | "FAILED"
  | "DISASSOCIATING"
  | "DISASSOCIATED";
/** Kind of association between a resource share and an entity. */
export type ResourceShareAssociationType = "PRINCIPAL" | "RESOURCE";
/** Status of a resource share invitation. */
export type ResourceShareInvitationStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
/** Feature set of a resource share. */
export type ResourceShareFeatureSet =
  | "CREATED_FROM_POLICY"
  | "PROMOTING_TO_STANDARD"
  | "STANDARD";
/** Kind of managed permission. */
export type PermissionType = "CUSTOMER_MANAGED" | "AWS_MANAGED";
/** Filter for the permission listing operation. */
export type PermissionTypeFilter = "ALL" | "AWS_MANAGED" | "CUSTOMER_MANAGED";
/** Feature set of a managed permission. */
export type PermissionFeatureSet = "CREATED_FROM_POLICY" | "PROMOTING_TO_STANDARD" | "STANDARD";
/** Attachment status of a managed permission version. */
export type PermissionStatus = "ATTACHABLE" | "UNATTACHABLE" | "DELETING" | "DELETED";
/** Scope filter for resource types and resources. */
export type ResourceRegionScopeFilter = "ALL" | "REGIONAL" | "GLOBAL";
/** Status of an asynchronous permission replacement task. */
export type ReplacePermissionAssociationsWorkStatus = "IN_PROGRESS" | "COMPLETED" | "FAILED";

/** A tag attached to a resource share or managed permission. */
export interface Tag {
  key?: string;
  value?: string;
}

/** A tag key plus the values that satisfy a filter. */
export interface TagFilter {
  tagKey?: string;
  tagValues?: string[];
}

/** A resource share as returned by the API. */
export interface ResourceShare {
  resourceShareArn?: Arn;
  name?: string;
  owningAccountId?: string;
  allowExternalPrincipals?: boolean;
  status?: ResourceShareStatus;
  statusMessage?: string;
  tags?: Tag[];
  creationTime?: string;
  lastUpdatedTime?: string;
  featureSet?: ResourceShareFeatureSet;
}

/** An association between a resource share and a principal or resource. */
export interface ResourceShareAssociation {
  resourceShareArn?: Arn;
  resourceShareName?: string;
  associatedEntity?: string;
  associationType?: ResourceShareAssociationType;
  status?: ResourceShareAssociationStatus;
  statusMessage?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
  external?: boolean;
}

/** An invitation for an account to join a resource share. */
export interface ResourceShareInvitation {
  resourceShareInvitationArn?: Arn;
  resourceShareName?: string;
  resourceShareArn?: Arn;
  senderAccountId?: string;
  receiverAccountId?: string;
  invitationTimestamp?: string;
  status?: ResourceShareInvitationStatus;
  resourceShareAssociations?: ResourceShareAssociation[];
  receiverArn?: Arn;
}

/** A principal that shares or is shared a resource. */
export interface Principal {
  id?: string;
  resourceShareArn?: Arn;
  creationTime?: string;
  lastUpdatedTime?: string;
  external?: boolean;
}

/** A shareable resource. */
export interface Resource {
  arn?: Arn;
  type?: string;
  resourceShareArn?: Arn;
  resourceShareName?: string;
  status?: string;
  statusMessage?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
  resourceRegionScope?: string;
}

/** Summary of a managed permission. */
export interface ResourceSharePermissionSummary {
  arn?: Arn;
  version?: string;
  defaultVersion?: boolean;
  name?: string;
  resourceType?: string;
  status?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
  isResourceTypeDefault?: boolean;
  permissionType?: PermissionType;
  featureSet?: PermissionFeatureSet;
  tags?: Tag[];
}

/** Full detail of a managed permission, including its policy text. */
export interface ResourceSharePermissionDetail extends ResourceSharePermissionSummary {
  permission?: string;
}

/** A managed permission associated with a resource share. */
export interface AssociatedPermission {
  arn?: Arn;
  permissionVersion?: string;
  defaultVersion?: boolean;
  resourceType?: string;
  status?: string;
  featureSet?: PermissionFeatureSet;
  lastUpdatedTime?: string;
  resourceShareArn?: Arn;
}

/** An asynchronous permission replacement task. */
export interface ReplacePermissionAssociationsWork {
  id?: string;
  fromPermissionArn?: Arn;
  fromPermissionVersion?: string;
  toPermissionArn?: Arn;
  toPermissionVersion?: string;
  status?: ReplacePermissionAssociationsWorkStatus;
  statusMessage?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
}

/** A shareable resource type and the service it belongs to. */
export interface ServiceNameAndResourceType {
  resourceType?: string;
  serviceName?: string;
  resourceRegionScope?: string;
}
