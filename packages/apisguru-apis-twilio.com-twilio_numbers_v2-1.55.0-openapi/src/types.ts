/**
 * TypeScript types for the Twilio Numbers API v2 (1.55.0).
 *
 * Derived from the OpenAPI 3.0.1 document served by `numbers.twilio.com`
 * (specs/valid/apisguru-apis-twilio.com-twilio_numbers_v2-1.55.0-openapi.json).
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** Standard Twilio pagination metadata envelope. */
export interface PageMeta {
  first_page_url?: string;
  key?: string;
  next_page_url?: string | null;
  page?: number;
  page_size?: number;
  previous_page_url?: string | null;
  url?: string;
}

/**
 * A page of list results. Twilio names the collection property per resource
 * (`items`, `results`, `end_user_types`, ...), so the key is part of the type.
 */
export type ListEnvelope<TItem, TKey extends string = "results"> = { meta?: PageMeta } & {
  [K in TKey]?: TItem[];
};

/** Status of an authorization document. */
export type AuthorizationDocumentStatus = "opened" | "signing" | "signed" | "canceled" | "failed";

/** Verification status shared by bundles and bundle copies. */
export type BundleStatus =
  | "draft"
  | "pending-review"
  | "in-review"
  | "twilio-rejected"
  | "twilio-approved"
  | "provisionally-approved";

/** Status of a hosted number order or dependent hosted number order. */
export type HostedNumberOrderStatus =
  | "received"
  | "verified"
  | "pending-loa"
  | "carrier-processing"
  | "completed"
  | "failed"
  | "action-required";

/** Request status of a bulk hosted number order. */
export type BulkHostedNumberOrderRequestStatus = "QUEUED" | "IN_PROGRESS" | "PROCESSED";

/** End user type discriminator. */
export type EndUserType = "individual" | "business";

/** HTTP methods accepted by Twilio webhook configuration fields. */
export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Capability flags of a hosted phone number. */
export interface PhoneNumberCapabilities {
  fax?: boolean;
  mms?: boolean;
  sms?: boolean;
  voice?: boolean;
}

/** Hosted number authorization document. */
export interface AuthorizationDocument {
  address_sid?: string | null;
  cc_emails?: string[] | null;
  date_created?: string | null;
  date_updated?: string | null;
  email?: string | null;
  links?: JsonObject | null;
  sid?: string | null;
  status?: AuthorizationDocumentStatus | null;
  url?: string | null;
}

/** Hosted number order that depends on an authorization document. */
export interface DependentHostedNumberOrder {
  account_sid?: string | null;
  address_sid?: string | null;
  bulk_hosting_request_sid?: string | null;
  capabilities?: PhoneNumberCapabilities | null;
  cc_emails?: string[] | null;
  contact_phone_number?: string | null;
  contact_title?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  email?: string | null;
  failure_reason?: string | null;
  friendly_name?: string | null;
  incoming_phone_number_sid?: string | null;
  next_step?: string | null;
  phone_number?: string | null;
  sid?: string | null;
  signing_document_sid?: string | null;
  status?: HostedNumberOrderStatus | null;
}

/** Hosted number order resource. */
export interface HostedNumberOrder {
  account_sid?: string | null;
  address_sid?: string | null;
  bulk_hosting_request_sid?: string | null;
  capabilities?: PhoneNumberCapabilities | null;
  cc_emails?: string[] | null;
  contact_phone_number?: string | null;
  contact_title?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  email?: string | null;
  failure_reason?: string | null;
  friendly_name?: string | null;
  incoming_phone_number_sid?: string | null;
  next_step?: string | null;
  phone_number?: string | null;
  sid?: string | null;
  signing_document_sid?: string | null;
  status?: HostedNumberOrderStatus | null;
  url?: string | null;
}

/** Bulk hosted number order resource. */
export interface BulkHostedNumberOrder {
  bulk_hosting_sid?: string | null;
  date_completed?: string | null;
  date_created?: string | null;
  friendly_name?: string | null;
  notification_email?: string | null;
  request_status?: BulkHostedNumberOrderRequestStatus | null;
  results?: unknown[] | null;
  total_count?: number | null;
  url?: string | null;
}

/** Regulatory compliance bundle. */
export interface Bundle {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  email?: string | null;
  friendly_name?: string | null;
  links?: JsonObject | null;
  regulation_sid?: string | null;
  sid?: string | null;
  status?: BundleStatus | null;
  status_callback?: string | null;
  url?: string | null;
  valid_until?: string | null;
}

/** Copy of a regulatory bundle. */
export interface BundleCopy {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  email?: string | null;
  friendly_name?: string | null;
  regulation_sid?: string | null;
  sid?: string | null;
  status?: BundleStatus | null;
  status_callback?: string | null;
  valid_until?: string | null;
}

/** Bundle evaluation result. */
export interface BundleEvaluation {
  account_sid?: string | null;
  bundle_sid?: string | null;
  date_created?: string | null;
  regulation_sid?: string | null;
  results?: unknown[] | null;
  sid?: string | null;
  status?: "compliant" | "noncompliant" | null;
  url?: string | null;
}

/** Item assignment linking an owned item to a bundle. */
export interface ItemAssignment {
  account_sid?: string | null;
  bundle_sid?: string | null;
  date_created?: string | null;
  object_sid?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** Result of replacing every item of a bundle. */
export interface ReplaceItems {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  email?: string | null;
  friendly_name?: string | null;
  regulation_sid?: string | null;
  sid?: string | null;
  status?: BundleStatus | null;
  status_callback?: string | null;
  valid_until?: string | null;
}

/** Regulatory end user. */
export interface EndUser {
  account_sid?: string | null;
  attributes?: JsonObject | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  sid?: string | null;
  type?: EndUserType | null;
  url?: string | null;
}

/** Regulatory end user type. */
export interface EndUserTypeResource {
  fields?: unknown[] | null;
  friendly_name?: string | null;
  machine_name?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** Regulatory requirement definition. */
export interface Regulation {
  end_user_type?: EndUserType | null;
  friendly_name?: string | null;
  iso_country?: string | null;
  number_type?: string | null;
  requirements?: unknown;
  sid?: string | null;
  url?: string | null;
}

/** Supporting document status. */
export type SupportingDocumentStatus =
  | "draft"
  | "pending-review"
  | "rejected"
  | "approved"
  | "expired"
  | "provisionally-approved";

/** Regulatory supporting document. */
export interface SupportingDocument {
  account_sid?: string | null;
  attributes?: JsonObject | null;
  date_created?: string | null;
  date_updated?: string | null;
  failure_reason?: string | null;
  friendly_name?: string | null;
  mime_type?: string | null;
  sid?: string | null;
  status?: SupportingDocumentStatus | null;
  type?: string | null;
  url?: string | null;
}

/** Regulatory supporting document type. */
export interface SupportingDocumentType {
  fields?: unknown[] | null;
  friendly_name?: string | null;
  machine_name?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** Body for `POST /v2/HostedNumber/AuthorizationDocuments`. */
export interface CreateAuthorizationDocumentParams {
  AddressSid: string;
  Email: string;
  ContactPhoneNumber: string;
  HostedNumberOrderSids: string[];
  CcEmails?: string[];
  ContactTitle?: string;
}

/** Body for `POST /v2/HostedNumber/Orders`. */
export interface CreateHostedNumberOrderParams {
  PhoneNumber: string;
  ContactPhoneNumber: string;
  AddressSid: string;
  Email: string;
  AccountSid?: string;
  CcEmails?: string[];
  ContactTitle?: string;
  FriendlyName?: string;
  SmsApplicationSid?: string;
  SmsCapability?: boolean;
  SmsFallbackMethod?: HttpMethod;
  SmsFallbackUrl?: string;
  SmsMethod?: HttpMethod;
  SmsUrl?: string;
  StatusCallbackMethod?: HttpMethod;
  StatusCallbackUrl?: string;
}

/** Body for `POST /v2/RegulatoryCompliance/Bundles`. */
export interface CreateBundleParams {
  FriendlyName: string;
  Email: string;
  EndUserType?: EndUserType;
  IsoCountry?: string;
  NumberType?: string;
  RegulationSid?: string;
  StatusCallback?: string;
}

/** Body for `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/Copies`. */
export interface CreateBundleCopyParams {
  FriendlyName?: string;
}

/** Body for `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/ItemAssignments`. */
export interface CreateItemAssignmentParams {
  ObjectSid: string;
}

/** Body for `POST /v2/RegulatoryCompliance/Bundles/{BundleSid}/ReplaceItems`. */
export interface CreateReplaceItemsParams {
  FromBundleSid: string;
}

/** Body for `POST /v2/RegulatoryCompliance/EndUsers`. */
export interface CreateEndUserParams {
  FriendlyName: string;
  Type: EndUserType;
  Attributes?: JsonObject;
}

/** Body for `POST /v2/RegulatoryCompliance/SupportingDocuments`. */
export interface CreateSupportingDocumentParams {
  FriendlyName: string;
  Type: string;
  Attributes?: JsonObject;
}

/** Body for `POST /v2/RegulatoryCompliance/Bundles/{Sid}`. */
export interface UpdateBundleParams {
  Email?: string;
  FriendlyName?: string;
  Status?: BundleStatus;
  StatusCallback?: string;
}

/** Body for `POST /v2/RegulatoryCompliance/EndUsers/{Sid}`. */
export interface UpdateEndUserParams {
  Attributes?: JsonObject;
  FriendlyName?: string;
}

/** Body for `POST /v2/RegulatoryCompliance/SupportingDocuments/{Sid}`. */
export interface UpdateSupportingDocumentParams {
  Attributes?: JsonObject;
  FriendlyName?: string;
}

/** Query parameters accepted by `GET /v2/HostedNumber/AuthorizationDocuments`. */
export interface ListAuthorizationDocumentParams {
  Email?: string;
  Status?: AuthorizationDocumentStatus;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Query parameters accepted by the dependent hosted number order list endpoint. */
export interface ListDependentHostedNumberOrderParams {
  Status?: HostedNumberOrderStatus;
  PhoneNumber?: string;
  IncomingPhoneNumberSid?: string;
  FriendlyName?: string;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Query parameters accepted by `GET /v2/HostedNumber/Orders`. */
export interface ListHostedNumberOrderParams {
  Status?: HostedNumberOrderStatus;
  SmsCapability?: boolean;
  PhoneNumber?: string;
  IncomingPhoneNumberSid?: string;
  FriendlyName?: string;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Query parameters accepted by the bulk hosted number order fetch endpoint. */
export interface FetchBulkHostedNumberOrderParams {
  OrderStatus?: string;
}

/** Sort keys accepted by `GET /v2/RegulatoryCompliance/Bundles`. */
export type BundleSortBy = "valid-until" | "date-updated";

/** Sort directions accepted by `GET /v2/RegulatoryCompliance/Bundles`. */
export type SortDirection = "ASC" | "DESC";

/** Query parameters accepted by `GET /v2/RegulatoryCompliance/Bundles`. */
export interface ListBundleParams {
  Status?: BundleStatus;
  FriendlyName?: string;
  RegulationSid?: string;
  IsoCountry?: string;
  NumberType?: string;
  HasValidUntilDate?: boolean;
  SortBy?: BundleSortBy;
  SortDirection?: SortDirection;
  ValidUntilDate?: string;
  "ValidUntilDate<"?: string;
  "ValidUntilDate>"?: string;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Query parameters accepted by `GET /v2/RegulatoryCompliance/Regulations`. */
export interface ListRegulationParams {
  EndUserType?: EndUserType;
  IsoCountry?: string;
  NumberType?: string;
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Pagination query parameters shared by every list endpoint. */
export interface PageParams {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Any JSON-serialisable value accepted as a request body. */
export type RequestBody = JsonObject | string | number | boolean | unknown[];
