/**
 * Resource models of the Azure Logic Apps Resource Provider integration
 * account surface (agreements, certificates, maps, partners, schemas).
 */

/** An empty metadata bag as used by the Logic Apps resource properties. */
export type MetadataBag = Record<string, unknown>;

/** SKU names accepted by an integration account. */
export type IntegrationAccountSkuName =
  | "NotSpecified"
  | "Free"
  | "Shared"
  | "Basic"
  | "Standard"
  | "Premium";

/** The SKU of an integration account. */
export interface IntegrationAccountSku {
  name?: IntegrationAccountSkuName;
}

/** The properties of an integration account. */
export type IntegrationAccountProperties = Record<string, never>;

/** An integration account resource. */
export interface IntegrationAccount {
  /** The resource id. */
  id?: string;
  /** The resource location. */
  location?: string;
  /** The resource name. */
  name?: string;
  /** The resource tags. */
  tags?: Record<string, string>;
  /** The resource type. */
  type?: string;
  properties?: IntegrationAccountProperties;
  sku?: IntegrationAccountSku;
}

/** The list of integration accounts. */
export interface IntegrationAccountListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccount[];
}

/** Agreement types understood by the B2B agreement engine. */
export type AgreementType = "NotSpecified" | "AS2" | "X12" | "Edifact";

/** Map types understood by the integration account map engine. */
export type MapType = "NotSpecified" | "Xslt";

/** Schema types understood by the integration account schema engine. */
export type SchemaType = "NotSpecified" | "Xml";

/** Partner types understood by the integration account partner engine. */
export type PartnerType = "NotSpecified" | "B2B";

/** A business identity of a B2B partner. */
export interface BusinessIdentity {
  /** The business identity qualifier. */
  Qualifier?: string;
  /** The business identity value. */
  Value?: string;
}

/** The B2B partner content. */
export interface B2BPartnerContent {
  /** The list of partner business identities. */
  businessIdentities?: BusinessIdentity[];
}

/** The partner content. */
export interface PartnerContent {
  b2b?: B2BPartnerContent;
}

/** The properties of an integration account agreement. */
export interface IntegrationAccountAgreementProperties {
  agreementType?: AgreementType;
  /** The changed time. */
  changedTime?: string;
  content?: Record<string, unknown>;
  /** The created time. */
  createdTime?: string;
  guestIdentity?: BusinessIdentity;
  /** The guest partner. */
  guestPartner?: string;
  hostIdentity?: BusinessIdentity;
  /** The host partner. */
  hostPartner?: string;
  /** The metadata. */
  metadata?: MetadataBag;
}

/** The base shape of every integration account child resource. */
export interface IntegrationAccountResource {
  /** The resource id. */
  id?: string;
  /** The resource location. */
  location?: string;
  /** The resource name. */
  name?: string;
  /** The resource tags. */
  tags?: Record<string, string>;
  /** The resource type. */
  type?: string;
}

/** An integration account agreement resource. */
export interface IntegrationAccountAgreement extends IntegrationAccountResource {
  properties?: IntegrationAccountAgreementProperties;
}

/** The list of integration account agreements. */
export interface IntegrationAccountAgreementListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountAgreement[];
}

/** A key vault reference used by an integration account certificate. */
export interface KeyVaultKeyReference {
  /** The private key name in key vault. */
  keyName?: string;
  /** The key vault reference. */
  keyVault?: {
    /** The resource id. */
    id?: string;
    /** The resource name. */
    name?: string;
    /** The resource type. */
    type?: string;
  };
  /** The private key version in key vault. */
  keyVersion?: string;
}

/** The properties of an integration account certificate. */
export interface IntegrationAccountCertificateProperties {
  /** The changed time. */
  changedTime?: string;
  /** The created time. */
  createdTime?: string;
  key?: KeyVaultKeyReference;
  /** The metadata. */
  metadata?: MetadataBag;
  /** The public certificate. */
  publicCertificate?: string;
}

/** An integration account certificate resource. */
export interface IntegrationAccountCertificate extends IntegrationAccountResource {
  properties?: IntegrationAccountCertificateProperties;
}

/** The list of integration account certificates. */
export interface IntegrationAccountCertificateListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountCertificate[];
}

/** A content hash of an integration account artifact. */
export interface IntegrationAccountContentHash {
  /** The content hash algorithm. */
  algorithm?: string;
  /** The content hash value. */
  value?: string;
}

/** A content link of an integration account artifact. */
export interface IntegrationAccountContentLink {
  contentHash?: IntegrationAccountContentHash;
  /** The content size. */
  contentSize?: number;
  /** The content version. */
  contentVersion?: string;
  /** The metadata. */
  metadata?: MetadataBag;
  /** The content link URI. */
  uri?: string;
}

/** The properties of an integration account map. */
export interface IntegrationAccountMapProperties {
  /** The changed time. */
  changedTime?: string;
  /** The content. */
  content?: MetadataBag;
  contentLink?: IntegrationAccountContentLink;
  /** The content type. */
  contentType?: string;
  /** The created time. */
  createdTime?: string;
  mapType?: MapType;
  /** The metadata. */
  metadata?: MetadataBag;
}

/** An integration account map resource. */
export interface IntegrationAccountMap extends IntegrationAccountResource {
  properties?: IntegrationAccountMapProperties;
}

/** The list of integration account maps. */
export interface IntegrationAccountMapListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountMap[];
}

/** The properties of an integration account partner. */
export interface IntegrationAccountPartnerProperties {
  /** The changed time. */
  changedTime?: string;
  content?: PartnerContent;
  /** The created time. */
  createdTime?: string;
  /** The metadata. */
  metadata?: MetadataBag;
  partnerType?: PartnerType;
}

/** An integration account partner resource. */
export interface IntegrationAccountPartner extends IntegrationAccountResource {
  properties?: IntegrationAccountPartnerProperties;
}

/** The list of integration account partners. */
export interface IntegrationAccountPartnerListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountPartner[];
}

/** The properties of an integration account schema. */
export interface IntegrationAccountSchemaProperties {
  /** The changed time. */
  changedTime?: string;
  /** The content. */
  content?: MetadataBag;
  contentLink?: IntegrationAccountContentLink;
  /** The content type. */
  contentType?: string;
  /** The created time. */
  createdTime?: string;
  /** The metadata. */
  metadata?: MetadataBag;
  schemaType?: SchemaType;
  /** The target namespace. */
  targetNamespace?: string;
}

/** An integration account schema resource. */
export interface IntegrationAccountSchema extends IntegrationAccountResource {
  properties?: IntegrationAccountSchemaProperties;
}

/** The list of integration account schemas. */
export interface IntegrationAccountSchemaListResult {
  /** The URL to get the next set of results. */
  nextLink?: string;
  value?: IntegrationAccountSchema[];
}

/** The integration account callback URL. */
export interface CallbackUrl {
  /** The URL value. */
  value?: string;
}
