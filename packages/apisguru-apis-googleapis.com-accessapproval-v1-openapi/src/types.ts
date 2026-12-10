/**
 * Type definitions mirroring the schemas of the Google Access Approval API v1
 * OpenAPI document (`specs/valid/apisguru-apis-googleapis.com-accessapproval-v1-openapi.json`).
 *
 * The parameter maps are `type` aliases (not interfaces) so they stay
 * assignable to the SDK's generic query record.
 */

/** A generic empty message returned by operations with no payload. */
export type Empty = Record<string, never> | { [key: string]: unknown };

/** Enrollment of a cloud resource into a specific service. */
export interface EnrolledService {
  /** The product for which Access Approval will be enrolled. */
  cloudProduct?: string;
  /** The enrollment level of the service. */
  enrollmentLevel?: "ENROLLMENT_LEVEL_UNSPECIFIED" | "BLOCK_ALL";
}

/** Settings on a project, folder or organization related to Access Approval. */
export interface AccessApprovalSettings {
  activeKeyVersion?: string;
  ancestorHasActiveKeyVersion?: boolean;
  enrolledAncestor?: boolean;
  enrolledServices?: EnrolledService[];
  invalidKeyVersion?: boolean;
  name?: string;
  notificationEmails?: string[];
  notificationPubsubTopic?: string;
  preferNoBroadApprovalRequests?: boolean;
  preferredRequestExpirationDays?: number;
}

/** Home office and physical location of the principal. */
export interface AccessLocations {
  principalOfficeCountry?: string;
  principalPhysicalLocationCountry?: string;
}

/** Justification attached to an approval request. */
export interface AccessReason {
  detail?: string;
  type?:
    | "TYPE_UNSPECIFIED"
    | "CUSTOMER_INITIATED_SUPPORT"
    | "GOOGLE_INITIATED_SERVICE"
    | "GOOGLE_INITIATED_REVIEW"
    | "THIRD_PARTY_DATA_REQUEST"
    | "GOOGLE_RESPONSE_TO_PRODUCTION_ALERT"
    | "CLOUD_INITIATED_ACCESS";
}

/** Information about the digital signature of a resource. */
export interface SignatureInfo {
  customerKmsKeyVersion?: string;
  googleKeyAlgorithm?: string;
  googlePublicKeyPem?: string;
  serializedApprovalRequest?: string;
  signature?: string;
}

/** A decision that has been made to approve access to a resource. */
export interface ApproveDecision {
  approveTime?: string;
  autoApproved?: boolean;
  expireTime?: string;
  invalidateTime?: string;
  signatureInfo?: SignatureInfo;
}

/** A decision that has been made to dismiss an approval request. */
export interface DismissDecision {
  dismissTime?: string;
  implicit?: boolean;
}

/** Properties associated with the resource of the request. */
export interface ResourceProperties {
  excludesDescendants?: boolean;
}

/** A request for the customer to approve access to a resource. */
export interface ApprovalRequest {
  approve?: ApproveDecision;
  dismiss?: DismissDecision;
  name?: string;
  requestTime?: string;
  requestedDuration?: string;
  requestedExpiration?: string;
  requestedLocations?: AccessLocations;
  requestedReason?: AccessReason;
  requestedResourceName?: string;
  requestedResourceProperties?: ResourceProperties;
}

/** Request to approve an approval request. */
export interface ApproveApprovalRequestMessage {
  expireTime?: string;
}

/** Request to dismiss an approval request. */
export type DismissApprovalRequestMessage = { [key: string]: unknown };

/** Request to invalidate an existing approval. */
export type InvalidateApprovalRequestMessage = { [key: string]: unknown };

/** Response to a listing of approval request objects. */
export interface ListApprovalRequestsResponse {
  approvalRequests?: ApprovalRequest[];
  nextPageToken?: string;
}

/**
 * The query parameters that the Google API discovery surface exposes on every
 * operation (`components.parameters` in the OpenAPI document).
 */
export type GoogleCommonParams = {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

/** Query parameters accepted when listing approval requests. */
export type ListApprovalRequestsParams = GoogleCommonParams & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters accepted when updating access approval settings. */
export type UpdateAccessApprovalSettingsParams = GoogleCommonParams & {
  updateMask?: string;
};
