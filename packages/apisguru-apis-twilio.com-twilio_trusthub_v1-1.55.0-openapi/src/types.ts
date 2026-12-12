/**
 * Domain types of the Twilio Trusthub v1 API.
 *
 * These describe the resources and request bodies of the API; the request
 * pipeline, retry policy and schema assembly they are used with live in
 * `@factory/core`.
 */
import type { JsonValue, PageOptions } from "@factory/core/trusthub-sdk";

/** Compliance inquiry session handle. */
export interface ComplianceInquiry {
  readonly customer_id?: string | null;
  readonly inquiry_id?: string | null;
  readonly inquiry_session_token?: string | null;
  readonly url?: string | null;
}

/** Compliance registration session handle. */
export interface ComplianceRegistration {
  readonly inquiry_id?: string | null;
  readonly inquiry_session_token?: string | null;
  readonly registration_id?: string | null;
  readonly url?: string | null;
}

/** Compliance tollfree inquiry session handle. */
export type ComplianceTollfreeInquiry = ComplianceRegistration;

/** Verification status of a Customer Profile or Trust Product. */
export type CustomerProfileStatus =
  | "draft"
  | "pending-review"
  | "in-review"
  | "twilio-rejected"
  | "twilio-approved";

/** Alias kept for the Trust Product resource, which shares the status enum. */
export type TrustProductStatus = CustomerProfileStatus;

/** A Customer Profile. */
export interface CustomerProfile {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly email?: string | null;
  readonly friendly_name?: string | null;
  readonly links?: { readonly [key: string]: string } | null;
  readonly policy_sid?: string | null;
  readonly sid?: string | null;
  readonly status?: CustomerProfileStatus | null;
  readonly status_callback?: string | null;
  readonly url?: string | null;
  readonly valid_until?: string | null;
}

/** A channel endpoint assignment on a Customer Profile. */
export interface CustomerProfileChannelEndpointAssignment {
  readonly account_sid?: string | null;
  readonly channel_endpoint_sid?: string | null;
  readonly channel_endpoint_type?: string | null;
  readonly customer_profile_sid?: string | null;
  readonly date_created?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** An entity assignment on a Customer Profile. */
export interface CustomerProfileEntityAssignment {
  readonly account_sid?: string | null;
  readonly customer_profile_sid?: string | null;
  readonly date_created?: string | null;
  readonly object_sid?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** A Customer Profile evaluation. */
export interface CustomerProfileEvaluation {
  readonly account_sid?: string | null;
  readonly customer_profile_sid?: string | null;
  readonly date_created?: string | null;
  readonly policy_sid?: string | null;
  readonly results?: readonly JsonValue[] | null;
  readonly sid?: string | null;
  readonly status?: "compliant" | "noncompliant" | null;
  readonly url?: string | null;
}

/** An End User. */
export interface EndUser {
  readonly account_sid?: string | null;
  readonly attributes?: JsonValue;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly sid?: string | null;
  readonly type?: string | null;
  readonly url?: string | null;
}

/** An End User Type. */
export interface EndUserType {
  readonly fields?: readonly JsonValue[] | null;
  readonly friendly_name?: string | null;
  readonly machine_name?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** A Trusthub policy. */
export interface Policy {
  readonly friendly_name?: string | null;
  readonly requirements?: JsonValue;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** Verification status of a Supporting Document. */
export type SupportingDocumentStatus =
  | "draft"
  | "pending-review"
  | "rejected"
  | "approved"
  | "expired"
  | "provisionally-approved";

/** A Supporting Document. */
export interface SupportingDocument {
  readonly account_sid?: string | null;
  readonly attributes?: JsonValue;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly mime_type?: string | null;
  readonly sid?: string | null;
  readonly status?: SupportingDocumentStatus | null;
  readonly type?: string | null;
  readonly url?: string | null;
}

/** A Supporting Document Type. */
export interface SupportingDocumentType {
  readonly fields?: readonly JsonValue[] | null;
  readonly friendly_name?: string | null;
  readonly machine_name?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** A Trust Product. */
export interface TrustProduct {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly email?: string | null;
  readonly friendly_name?: string | null;
  readonly links?: { readonly [key: string]: string } | null;
  readonly policy_sid?: string | null;
  readonly sid?: string | null;
  readonly status?: TrustProductStatus | null;
  readonly status_callback?: string | null;
  readonly url?: string | null;
  readonly valid_until?: string | null;
}

/** A channel endpoint assignment on a Trust Product. */
export interface TrustProductChannelEndpointAssignment {
  readonly account_sid?: string | null;
  readonly channel_endpoint_sid?: string | null;
  readonly channel_endpoint_type?: string | null;
  readonly date_created?: string | null;
  readonly sid?: string | null;
  readonly trust_product_sid?: string | null;
  readonly url?: string | null;
}

/** An entity assignment on a Trust Product. */
export interface TrustProductEntityAssignment {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly object_sid?: string | null;
  readonly sid?: string | null;
  readonly trust_product_sid?: string | null;
  readonly url?: string | null;
}

/** A Trust Product evaluation. */
export interface TrustProductEvaluation {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly policy_sid?: string | null;
  readonly results?: readonly JsonValue[] | null;
  readonly sid?: string | null;
  readonly status?: "compliant" | "noncompliant" | null;
  readonly trust_product_sid?: string | null;
  readonly url?: string | null;
}

/** Body accepted when creating a compliance inquiry. */
export interface CreateComplianceInquiryParams {
  readonly PrimaryProfileSid: string;
  readonly NotificationEmail?: string;
}

/** Body accepted when resuming a compliance inquiry. */
export interface UpdateComplianceInquiryParams {
  readonly PrimaryProfileSid?: string;
}

/** Body accepted when creating a GB compliance registration inquiry. */
export interface CreateComplianceRegistrationParams {
  readonly EndUserType: string;
  readonly PhoneNumberType: string;
  readonly AddressCity?: string;
  readonly AddressCountryCode?: string;
  readonly AddressPostalCode?: string;
  readonly AddressStreet?: string;
  readonly AddressStreetSecondary?: string;
  readonly AddressSubdivision?: string;
  readonly AcceptedNotificationReceipt?: boolean;
  readonly AuthorizedRepresentative1DateOfBirth?: string;
  readonly AuthorizedRepresentative1Email?: string;
  readonly AuthorizedRepresentative1FirstName?: string;
  readonly AuthorizedRepresentative1LastName?: string;
  readonly AuthorizedRepresentative1Phone?: string;
  readonly BusinessIdentityType?: string;
  readonly BusinessLegalName?: string;
  readonly BusinessRegistrationAuthority?: string;
  readonly BusinessRegistrationNumber?: string;
  readonly BusinessWebsiteUrl?: string;
  readonly DateOfBirth?: string;
  readonly EmergencyAddressCity?: string;
  readonly EmergencyAddressCountryCode?: string;
  readonly EmergencyAddressPostalCode?: string;
  readonly EmergencyAddressStreet?: string;
  readonly EmergencyAddressStreetSecondary?: string;
  readonly EmergencyAddressSubdivision?: string;
  readonly File?: string;
  readonly FileName?: string;
  readonly FirstName?: string;
  readonly FriendlyName?: string;
  readonly IndividualEmail?: string;
  readonly IndividualPhone?: string;
  readonly IsIsvEmbed?: boolean;
  readonly LastName?: string;
  readonly NotificationEmail?: string;
  readonly UseAddressAsEmergencyAddress?: boolean;
}

/** Body accepted when creating a tollfree verification inquiry. */
export interface CreateComplianceTollfreeInquiryParams {
  readonly TollfreePhoneNumber: string;
  readonly NotificationEmail: string;
  readonly AdditionalInformation?: string;
  readonly BusinessCity?: string;
  readonly BusinessContactEmail?: string;
  readonly BusinessContactFirstName?: string;
  readonly BusinessContactLastName?: string;
  readonly BusinessContactPhone?: string;
  readonly BusinessCountry?: string;
  readonly BusinessName?: string;
  readonly BusinessPostalCode?: string;
  readonly BusinessStateProvinceRegion?: string;
  readonly BusinessStreetAddress?: string;
  readonly BusinessStreetAddress2?: string;
  readonly BusinessWebsite?: string;
  readonly MessageVolume?: string;
  readonly OptInImageUrls?: readonly string[];
  readonly OptInType?: string;
  readonly ProductionMessageSample?: string;
  readonly UseCaseCategories?: readonly string[];
  readonly UseCaseSummary?: string;
}

/** Body accepted when creating a Customer Profile. */
export interface CreateCustomerProfileParams {
  readonly FriendlyName: string;
  readonly Email: string;
  readonly PolicySid: string;
  readonly StatusCallback?: string;
}

/** Body accepted when updating a Customer Profile. */
export interface UpdateCustomerProfileParams {
  readonly Email?: string;
  readonly FriendlyName?: string;
  readonly Status?: CustomerProfileStatus;
  readonly StatusCallback?: string;
}

/** Query accepted when listing Customer Profiles. */
export interface ListCustomerProfileParams extends PageOptions {
  readonly status?: CustomerProfileStatus;
  readonly friendlyName?: string;
  readonly policySid?: string;
}

/** Body accepted when creating a channel endpoint assignment. */
export interface CreateChannelEndpointAssignmentParams {
  readonly ChannelEndpointType: string;
  readonly ChannelEndpointSid: string;
}

/** Query accepted when listing channel endpoint assignments. */
export interface ListChannelEndpointAssignmentParams extends PageOptions {
  readonly channelEndpointSid?: string;
  readonly channelEndpointSids?: string;
}

/** Body accepted when creating an entity assignment. */
export interface CreateEntityAssignmentParams {
  readonly ObjectSid: string;
}

/** Body accepted when creating an evaluation. */
export interface CreateEvaluationParams {
  readonly PolicySid: string;
}

/** Body accepted when creating an End User. */
export interface CreateEndUserParams {
  readonly FriendlyName: string;
  readonly Type: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when updating an End User. */
export interface UpdateEndUserParams {
  readonly FriendlyName?: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when creating a Supporting Document. */
export interface CreateSupportingDocumentParams {
  readonly FriendlyName: string;
  readonly Type: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when updating a Supporting Document. */
export interface UpdateSupportingDocumentParams {
  readonly FriendlyName?: string;
  readonly Attributes?: JsonValue;
}

/** Body accepted when creating a Trust Product. */
export interface CreateTrustProductParams {
  readonly FriendlyName: string;
  readonly Email: string;
  readonly PolicySid: string;
  readonly StatusCallback?: string;
}

/** Body accepted when updating a Trust Product. */
export interface UpdateTrustProductParams {
  readonly Email?: string;
  readonly FriendlyName?: string;
  readonly Status?: TrustProductStatus;
  readonly StatusCallback?: string;
}

/** Query accepted when listing Trust Products. */
export interface ListTrustProductParams extends PageOptions {
  readonly status?: TrustProductStatus;
  readonly friendlyName?: string;
  readonly policySid?: string;
}
