/**
 * Type-only surface of the Adyen Legal Entity Management SDK.
 * Every declaration here is erased at build time, keeping the runtime bundle lean.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type TermsOfServiceType =
  | "adyenAccount"
  | "adyenCapital"
  | "adyenCard"
  | "adyenForPlatformsAdvanced"
  | "adyenForPlatformsManage"
  | "adyenFranchisee"
  | "adyenIssuing"
  | "adyenPccr";

export type LegalEntityType = "individual" | "organization" | "soleProprietorship" | "trust" | "unincorporatedPartnership";

export interface Address {
  city?: string;
  country: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
  street2?: string;
}

export interface Name {
  firstName: string;
  infix?: string;
  lastName: string;
}

export interface PhoneNumber {
  number: string;
  type?: string;
}

export interface BirthData {
  dateOfBirth?: string;
}

export interface IdentificationData {
  cardNumber?: string;
  expiryDate?: string;
  issuerCountry?: string;
  issuerState?: string;
  nationalIdExempt?: boolean;
  number?: string;
  type: "nationalIdNumber";
}

export interface WebData {
  webAddress?: string;
  webAddressId?: string;
}

export interface WebDataExemption {
  reason?: "noOnlinePresence" | "notCollectedDuringOnboarding";
}

export interface TaxInformation {
  country?: string;
  number?: string;
  type?: string;
}

export interface Individual {
  birthData?: BirthData;
  email?: string;
  identificationData?: IdentificationData;
  name: Name;
  nationality?: string;
  phone?: PhoneNumber;
  residentialAddress: Address;
  taxInformation?: TaxInformation[];
  webData?: WebData;
}

export interface StockData {
  marketIdentifier?: string;
  stockNumber?: string;
  tickerSymbol?: string;
}

export interface TaxReportingClassification {
  businessType?:
    | "other"
    | "listedPublicCompany"
    | "subsidiaryOfListedPublicCompany"
    | "governmentalOrganization"
    | "internationalOrganization"
    | "financialInstitution.";
  financialInstitutionNumber?: string;
  mainSourceOfIncome?: "businessOperation" | "realEstateSales" | "investmentInterestOrRoyalty" | "propertyRental" | "other";
  type?: "nonFinancialNonReportable" | "financialNonReportable" | "nonFinancialActive" | "nonFinancialPassive";
}

export interface Organization {
  dateOfIncorporation?: string;
  description?: string;
  doingBusinessAs?: string;
  email?: string;
  legalName: string;
  phone?: PhoneNumber;
  principalPlaceOfBusiness?: Address;
  registeredAddress: Address;
  registrationNumber?: string;
  stockData?: StockData;
  taxInformation?: TaxInformation[];
  taxReportingClassification?: TaxReportingClassification;
  type?:
    | "associationIncorporated"
    | "governmentalOrganization"
    | "listedPublicCompany"
    | "nonProfit"
    | "partnershipIncorporated"
    | "privateCompany";
  vatAbsenceReason?: "industryExemption" | "belowTaxThreshold";
  vatNumber?: string;
  webData?: WebData;
}

export interface UndefinedBeneficiary {
  description?: string;
  reference?: string;
}

export interface Trust {
  countryOfGoverningLaw: string;
  dateOfIncorporation?: string;
  description?: string;
  doingBusinessAs?: string;
  name: string;
  principalPlaceOfBusiness?: Address;
  registeredAddress: Address;
  registrationNumber?: string;
  taxInformation?: TaxInformation[];
  type:
    | "cashManagementTrust"
    | "corporateUnitTrust"
    | "deceasedEstate"
    | "discretionaryInvestmentTrust"
    | "discretionaryServicesManagementTrust"
    | "discretionaryTradingTrust"
    | "firstHomeSaverAccountsTrust"
    | "fixedTrust"
    | "fixedUnitTrust"
    | "hybridTrust"
    | "listedPublicUnitTrust"
    | "otherTrust"
    | "pooledSuperannuationTrust"
    | "publicTradingTrust"
    | "unlistedPublicUnitTrust";
  undefinedBeneficiaryInfo?: UndefinedBeneficiary[];
  vatAbsenceReason?: "industryExemption" | "belowTaxThreshold";
  vatNumber?: string;
}

export interface SoleProprietorship {
  countryOfGoverningLaw: string;
  dateOfIncorporation?: string;
  description?: string;
  doingBusinessAs?: string;
  name: string;
  principalPlaceOfBusiness?: Address;
  registeredAddress: Address;
  registrationNumber?: string;
  taxInformation?: TaxInformation[];
  vatAbsenceReason?: "industryExemption" | "belowTaxThreshold";
  vatNumber?: string;
}

export interface UnincorporatedPartnership {
  countryOfGoverningLaw: string;
  dateOfIncorporation?: string;
  description?: string;
  doingBusinessAs?: string;
  name: string;
  principalPlaceOfBusiness?: Address;
  registeredAddress: Address;
  registrationNumber?: string;
  taxInformation?: TaxInformation[];
  type: string;
  vatAbsenceReason?: "industryExemption" | "belowTaxThreshold";
  vatNumber?: string;
}

export type LegalEntityAssociationType =
  | "definedBeneficiary"
  | "director"
  | "pciSignatory"
  | "protector"
  | "secondaryTrustee"
  | "settlor"
  | "signatory"
  | "soleProprietorship"
  | "trust"
  | "trustOwnership"
  | "uboThroughControl"
  | "uboThroughOwnership"
  | "ultimateParentCompany"
  | "undefinedBeneficiary";

export interface LegalEntityAssociation {
  associatorId?: string;
  entityType?: string;
  jobTitle?: string;
  legalEntityId: string;
  name?: string;
  settlorExemptionReason?: string[];
  type: LegalEntityAssociationType;
}

export interface Amount {
  currency?: string;
  value?: number;
}

export interface CapabilitySettings {
  amountPerIndustry?: Record<string, Amount>;
  authorizedCardUsers?: boolean;
  fundingSource?: ("credit" | "debit" | "prepaid")[];
  interval?: "daily" | "monthly" | "weekly";
  maxAmount?: Amount;
}

export interface RemediatingAction {
  code?: string;
  message?: string;
}

export interface VerificationErrorSummary {
  capabilities?: string[];
  code?: string;
  message?: string;
  remediatingActions?: RemediatingAction[];
  subErrors?: VerificationErrorSummary[];
  type?: "dataMissing" | "dataReview" | "invalidInput" | "pendingStatus" | "rejected";
}

export interface CapabilityProblemEntity {
  documents?: string[];
  id?: string;
  owner?: { documents?: string[]; id?: string; type?: "BankAccount" | "Document" | "LegalEntity" | "product" };
  type?: "BankAccount" | "Document" | "LegalEntity" | "product";
}

export interface CapabilityProblem {
  entity?: CapabilityProblemEntity;
  verificationErrors?: VerificationErrorSummary[];
}

export interface SupportingEntityCapability {
  allowed?: boolean;
  id?: string;
  requested?: boolean;
  verificationStatus?: string;
}

export interface LegalEntityCapability {
  allowed?: boolean;
  allowedLevel?: "high" | "low" | "medium" | "notApplicable";
  allowedSettings?: CapabilitySettings;
  requested?: boolean;
  requestedLevel?: "high" | "low" | "medium" | "notApplicable";
  requestedSettings?: CapabilitySettings;
  transferInstruments?: SupportingEntityCapability[];
  verificationStatus?: string;
}

export interface VerificationDeadline {
  capabilities?: string[];
  entityIds?: string[];
  expiresAt: string;
}

export interface TransferInstrumentReference {
  accountIdentifier: string;
  id: string;
  realLastFour?: string;
  trustedSource?: boolean;
}

export interface EntityReference {
  id?: string;
}

export interface DocumentPage {
  pageName?: string;
  pageNumber?: number;
  type?: "BACK" | "FRONT" | "UNDEFINED";
}

export interface DocumentReference {
  active?: boolean;
  description?: string;
  fileName?: string;
  id?: string;
  modificationDate?: string;
  pages?: DocumentPage[];
  type?: string;
}

export interface LegalEntity {
  capabilities?: Record<string, LegalEntityCapability>;
  documentDetails?: DocumentReference[];
  documents?: EntityReference[];
  entityAssociations?: LegalEntityAssociation[];
  id: string;
  individual?: Individual;
  organization?: Organization;
  problems?: CapabilityProblem[];
  reference?: string;
  soleProprietorship?: SoleProprietorship;
  transferInstruments?: TransferInstrumentReference[];
  trust?: Trust;
  type?: LegalEntityType;
  unincorporatedPartnership?: UnincorporatedPartnership;
  verificationDeadlines?: VerificationDeadline[];
  verificationPlan?: string;
}

export interface LegalEntityInfo {
  capabilities?: Record<string, LegalEntityCapability>;
  entityAssociations?: LegalEntityAssociation[];
  individual?: Individual;
  organization?: Organization;
  reference?: string;
  soleProprietorship?: SoleProprietorship;
  trust?: Trust;
  type?: LegalEntityType;
  unincorporatedPartnership?: UnincorporatedPartnership;
  verificationPlan?: string;
}

export interface LegalEntityInfoRequiredType extends LegalEntityInfo {
  type: LegalEntityType;
}

export interface SourceOfFunds {
  acquiringBusinessLineId?: string;
  adyenProcessedFunds?: boolean;
  description?: string;
  type?: "business";
}

export type BusinessLineService = "paymentProcessing" | "banking";

export interface BusinessLine {
  capability?: "receivePayments" | "receiveFromPlatformPayments" | "issueBankAccount";
  id: string;
  industryCode: string;
  legalEntityId: string;
  problems?: CapabilityProblem[];
  salesChannels?: string[];
  service: BusinessLineService;
  sourceOfFunds?: SourceOfFunds;
  webData?: WebData[];
  webDataExemption?: WebDataExemption;
}

export interface BusinessLineInfo {
  capability?: "receivePayments" | "receiveFromPlatformPayments" | "issueBankAccount";
  industryCode: string;
  legalEntityId: string;
  salesChannels?: string[];
  service: BusinessLineService;
  sourceOfFunds?: SourceOfFunds;
  webData?: WebData[];
  webDataExemption?: WebDataExemption;
}

export interface BusinessLineInfoUpdate {
  capability?: "receivePayments" | "receiveFromPlatformPayments" | "issueBankAccount";
  industryCode?: string;
  legalEntityId?: string;
  salesChannels?: string[];
  service?: BusinessLineService;
  sourceOfFunds?: SourceOfFunds;
  webData?: WebData[];
  webDataExemption?: WebDataExemption;
}

export interface BusinessLines {
  businessLines: BusinessLine[];
}

export interface Attachment {
  content: string;
  contentType?: string;
  filename?: string;
  pageName?: string;
  pageType?: string;
}

export interface OwnerEntity {
  id: string;
  type: string;
}

export type DocumentType =
  | "bankStatement"
  | "driversLicense"
  | "identityCard"
  | "nationalIdNumber"
  | "passport"
  | "proofOfAddress"
  | "proofOfNationalIdNumber"
  | "proofOfResidency"
  | "registrationDocument"
  | "vatDocument"
  | "proofOfOrganizationTaxInfo"
  | "proofOfIndividualTaxId"
  | "proofOfOwnership"
  | "proofOfSignatory"
  | "liveSelfie"
  | "proofOfIndustry"
  | "constitutionalDocument"
  | "proofOfFundingOrWealthSource";

export interface Document {
  attachment?: Attachment;
  attachments?: Attachment[];
  creationDate?: string;
  description: string;
  expiryDate?: string;
  fileName?: string;
  id?: string;
  issuerCountry?: string;
  issuerState?: string;
  modificationDate?: string;
  number?: string;
  owner?: OwnerEntity;
  type: DocumentType;
}

export interface AdditionalBankIdentification {
  code?: string;
  type?: "gbSortCode" | "usRoutingNumber";
}

export interface BankAccountInfo {
  accountIdentification?: Record<string, unknown>;
  accountType?: string;
  bankName?: string;
  countryCode?: string;
  trustedSource?: boolean;
}

export interface TransferInstrument {
  bankAccount: BankAccountInfo;
  capabilities?: Record<string, SupportingEntityCapability>;
  documentDetails?: DocumentReference[];
  id: string;
  legalEntityId: string;
  problems?: CapabilityProblem[];
  type: "bankAccount" | "recurringDetail";
}

export interface TransferInstrumentInfo {
  bankAccount: BankAccountInfo;
  legalEntityId: string;
  type: "bankAccount" | "recurringDetail";
}

export interface OnboardingLink {
  url?: string;
}

export interface OnboardingLinkInfo {
  locale?: string;
  redirectUrl?: string;
  settings?: Record<string, boolean>;
  themeId?: string;
}

export interface OnboardingTheme {
  createdAt: string;
  description?: string;
  id: string;
  properties: Record<string, string>;
  updatedAt?: string;
}

export interface OnboardingThemes {
  next?: string;
  previous?: string;
  themes: OnboardingTheme[];
}

export interface DataReviewConfirmationResponse {
  dataReviewedAt?: string;
}

export interface GeneratePciDescriptionRequest {
  additionalSalesChannels?: ("eCommerce" | "ecomMoto" | "pos" | "posMoto")[];
  language?: string;
}

export interface GeneratePciDescriptionResponse {
  content?: string;
  language?: string;
  pciTemplateReferences?: string[];
}

export interface PciDocumentInfo {
  createdAt?: string;
  id?: string;
  validUntil?: string;
}

export interface GetPciQuestionnaireInfosResponse {
  data?: PciDocumentInfo[];
}

export interface GetPciQuestionnaireResponse {
  content?: string;
  createdAt?: string;
  id?: string;
  validUntil?: string;
}

export interface PciSigningRequest {
  pciTemplateReferences: string[];
  signedBy: string;
}

export interface PciSigningResponse {
  pciQuestionnaireIds?: string[];
  signedBy?: string;
}

export interface GetTermsOfServiceDocumentRequest {
  language: string;
  type: TermsOfServiceType;
}

export interface GetTermsOfServiceDocumentResponse {
  document?: string;
  id?: string;
  language?: string;
  termsOfServiceDocumentId?: string;
  type?: TermsOfServiceType;
}

export interface AcceptTermsOfServiceRequest {
  acceptedBy: string;
  ipAddress?: string;
}

export interface AcceptTermsOfServiceResponse {
  acceptedBy?: string;
  id?: string;
  ipAddress?: string;
  language?: string;
  termsOfServiceDocumentId?: string;
  type?: TermsOfServiceType;
}

export interface TermsOfServiceAcceptanceInfo {
  acceptedBy?: string;
  acceptedFor?: string;
  createdAt?: string;
  id?: string;
  type?: TermsOfServiceType;
}

export interface GetTermsOfServiceAcceptanceInfosResponse {
  data?: TermsOfServiceAcceptanceInfo[];
}

export interface CalculateTermsOfServiceStatusResponse {
  termsOfServiceTypes?: TermsOfServiceType[];
}

export interface VerificationErrors {
  problems?: CapabilityProblem[];
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export interface SDKConfig {
  /** Base URL of the service, defaults to the Adyen test endpoint. */
  baseUrl?: string;
  /** API key sent as the `X-API-Key` header. */
  apiKey?: string;
  /** Basic authentication credentials (`user:password`). */
  basicAuth?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}
