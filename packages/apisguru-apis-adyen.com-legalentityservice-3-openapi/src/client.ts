/**
 * Zero-dependency TypeScript SDK for the Adyen Legal Entity Management API (v3).
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const DEFAULT_BASE_URL = "https://kyc-test.adyen.com/lem/v3";

/** The (method, path) pairs of the Legal Entity Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/businessLines", operationId: "post-businessLines" },
  { method: "DELETE", path: "/businessLines/{id}", operationId: "delete-businessLines-id" },
  { method: "GET", path: "/businessLines/{id}", operationId: "get-businessLines-id" },
  { method: "PATCH", path: "/businessLines/{id}", operationId: "patch-businessLines-id" },
  { method: "POST", path: "/documents", operationId: "post-documents" },
  { method: "DELETE", path: "/documents/{id}", operationId: "delete-documents-id" },
  { method: "GET", path: "/documents/{id}", operationId: "get-documents-id" },
  { method: "PATCH", path: "/documents/{id}", operationId: "patch-documents-id" },
  { method: "POST", path: "/legalEntities", operationId: "post-legalEntities" },
  { method: "GET", path: "/legalEntities/{id}", operationId: "get-legalEntities-id" },
  { method: "PATCH", path: "/legalEntities/{id}", operationId: "patch-legalEntities-id" },
  { method: "GET", path: "/legalEntities/{id}/businessLines", operationId: "get-legalEntities-id-businessLines" },
  {
    method: "POST",
    path: "/legalEntities/{id}/checkVerificationErrors",
    operationId: "post-legalEntities-id-checkVerificationErrors",
  },
  { method: "POST", path: "/legalEntities/{id}/confirmDataReview", operationId: "post-legalEntities-id-confirmDataReview" },
  { method: "POST", path: "/legalEntities/{id}/onboardingLinks", operationId: "post-legalEntities-id-onboardingLinks" },
  { method: "GET", path: "/legalEntities/{id}/pciQuestionnaires", operationId: "get-legalEntities-id-pciQuestionnaires" },
  {
    method: "POST",
    path: "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates",
    operationId: "post-legalEntities-id-pciQuestionnaires-generatePciTemplates",
  },
  {
    method: "POST",
    path: "/legalEntities/{id}/pciQuestionnaires/signPciTemplates",
    operationId: "post-legalEntities-id-pciQuestionnaires-signPciTemplates",
  },
  {
    method: "GET",
    path: "/legalEntities/{id}/pciQuestionnaires/{pciid}",
    operationId: "get-legalEntities-id-pciQuestionnaires-pciid",
  },
  { method: "POST", path: "/legalEntities/{id}/termsOfService", operationId: "post-legalEntities-id-termsOfService" },
  {
    method: "PATCH",
    path: "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}",
    operationId: "patch-legalEntities-id-termsOfService-termsofservicedocumentid",
  },
  {
    method: "GET",
    path: "/legalEntities/{id}/termsOfServiceAcceptanceInfos",
    operationId: "get-legalEntities-id-termsOfServiceAcceptanceInfos",
  },
  { method: "GET", path: "/legalEntities/{id}/termsOfServiceStatus", operationId: "get-legalEntities-id-termsOfServiceStatus" },
  { method: "GET", path: "/themes", operationId: "get-themes" },
  { method: "GET", path: "/themes/{id}", operationId: "get-themes-id" },
  { method: "POST", path: "/transferInstruments", operationId: "post-transferInstruments" },
  { method: "DELETE", path: "/transferInstruments/{id}", operationId: "delete-transferInstruments-id" },
  { method: "GET", path: "/transferInstruments/{id}", operationId: "get-transferInstruments-id" },
  { method: "PATCH", path: "/transferInstruments/{id}", operationId: "patch-transferInstruments-id" },
] as const;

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

export class LegalEntityError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LegalEntityError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new LegalEntityError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new LegalEntityError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new LegalEntityError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new LegalEntityError(`Missing path parameter: ${key}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

function buildQuery(query: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) search.set(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
}

export class LegalEntityClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const path = fillPath(template, options.pathParams ?? {});
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, `${path}${buildQuery(options.query ?? {})}`);

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        if (value !== undefined) headers.set(key, headerValue(value, key));
      }
      if (this.cfg.apiKey) {
        headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
      } else if (this.cfg.basicAuth) {
        headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new LegalEntityError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new LegalEntityError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof LegalEntityError && error.status !== 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw new LegalEntityError("Request retries exhausted", 0, undefined);
  }

  /** Create a business line. `POST /businessLines` */
  createBusinessLine(body: BusinessLineInfo): Promise<BusinessLine> {
    return this.request<BusinessLine>("POST", "/businessLines", { body });
  }

  /** Delete a business line. `DELETE /businessLines/{id}` */
  deleteBusinessLine(id: string): Promise<void> {
    return this.request<void>("DELETE", "/businessLines/{id}", { pathParams: { id } });
  }

  /** Get a business line. `GET /businessLines/{id}` */
  getBusinessLine(id: string): Promise<BusinessLine> {
    return this.request<BusinessLine>("GET", "/businessLines/{id}", { pathParams: { id } });
  }

  /** Update a business line. `PATCH /businessLines/{id}` */
  updateBusinessLine(id: string, body: BusinessLineInfoUpdate): Promise<BusinessLine> {
    return this.request<BusinessLine>("PATCH", "/businessLines/{id}", { pathParams: { id }, body });
  }

  /** Upload a document for verification checks. `POST /documents` */
  uploadDocumentForVerificationChecks(body: Document, requestedVerificationCode?: string): Promise<Document> {
    return this.request<Document>("POST", "/documents", {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Delete a document. `DELETE /documents/{id}` */
  deleteDocument(id: string): Promise<void> {
    return this.request<void>("DELETE", "/documents/{id}", { pathParams: { id } });
  }

  /** Get a document. `GET /documents/{id}` */
  getDocument(id: string, skipContent?: boolean): Promise<Document> {
    return this.request<Document>("GET", "/documents/{id}", {
      pathParams: { id },
      query: { skipContent },
    });
  }

  /** Update a document. `PATCH /documents/{id}` */
  updateDocument(id: string, body: Document, requestedVerificationCode?: string): Promise<Document> {
    return this.request<Document>("PATCH", "/documents/{id}", {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Create a legal entity. `POST /legalEntities` */
  createLegalEntity(body: LegalEntityInfoRequiredType, requestedVerificationCode?: string): Promise<LegalEntity> {
    return this.request<LegalEntity>("POST", "/legalEntities", {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Get a legal entity. `GET /legalEntities/{id}` */
  getLegalEntity(id: string): Promise<LegalEntity> {
    return this.request<LegalEntity>("GET", "/legalEntities/{id}", { pathParams: { id } });
  }

  /** Update a legal entity. `PATCH /legalEntities/{id}` */
  updateLegalEntity(id: string, body: LegalEntityInfo, requestedVerificationCode?: string): Promise<LegalEntity> {
    return this.request<LegalEntity>("PATCH", "/legalEntities/{id}", {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Get all business lines under a legal entity. `GET /legalEntities/{id}/businessLines` */
  getAllBusinessLinesUnderLegalEntity(id: string): Promise<BusinessLines> {
    return this.request<BusinessLines>("GET", "/legalEntities/{id}/businessLines", { pathParams: { id } });
  }

  /** Check a legal entity's verification errors. `POST /legalEntities/{id}/checkVerificationErrors` */
  checkLegalEntitysVerificationErrors(id: string): Promise<VerificationErrors> {
    return this.request<VerificationErrors>("POST", "/legalEntities/{id}/checkVerificationErrors", { pathParams: { id } });
  }

  /** Confirm data review. `POST /legalEntities/{id}/confirmDataReview` */
  confirmDataReview(id: string): Promise<DataReviewConfirmationResponse> {
    return this.request<DataReviewConfirmationResponse>("POST", "/legalEntities/{id}/confirmDataReview", {
      pathParams: { id },
    });
  }

  /** Get a link to an Adyen-hosted onboarding page. `POST /legalEntities/{id}/onboardingLinks` */
  getLinkToAdyenhostedOnboardingPage(id: string, body: OnboardingLinkInfo): Promise<OnboardingLink> {
    return this.request<OnboardingLink>("POST", "/legalEntities/{id}/onboardingLinks", {
      pathParams: { id },
      body,
    });
  }

  /** Get PCI questionnaire details. `GET /legalEntities/{id}/pciQuestionnaires` */
  getPciQuestionnaireDetails(id: string): Promise<GetPciQuestionnaireInfosResponse> {
    return this.request<GetPciQuestionnaireInfosResponse>("GET", "/legalEntities/{id}/pciQuestionnaires", {
      pathParams: { id },
    });
  }

  /** Generate PCI questionnaire. `POST /legalEntities/{id}/pciQuestionnaires/generatePciTemplates` */
  generatePciQuestionnaire(id: string, body: GeneratePciDescriptionRequest): Promise<GeneratePciDescriptionResponse> {
    return this.request<GeneratePciDescriptionResponse>(
      "POST",
      "/legalEntities/{id}/pciQuestionnaires/generatePciTemplates",
      { pathParams: { id }, body }
    );
  }

  /** Sign PCI questionnaire. `POST /legalEntities/{id}/pciQuestionnaires/signPciTemplates` */
  signPciQuestionnaire(id: string, body: PciSigningRequest): Promise<PciSigningResponse> {
    return this.request<PciSigningResponse>("POST", "/legalEntities/{id}/pciQuestionnaires/signPciTemplates", {
      pathParams: { id },
      body,
    });
  }

  /** Get PCI questionnaire. `GET /legalEntities/{id}/pciQuestionnaires/{pciid}` */
  getPciQuestionnaire(id: string, pciid: string): Promise<GetPciQuestionnaireResponse> {
    return this.request<GetPciQuestionnaireResponse>("GET", "/legalEntities/{id}/pciQuestionnaires/{pciid}", {
      pathParams: { id, pciid },
    });
  }

  /** Get Terms of Service document. `POST /legalEntities/{id}/termsOfService` */
  getTermsOfServiceDocument(id: string, body: GetTermsOfServiceDocumentRequest): Promise<GetTermsOfServiceDocumentResponse> {
    return this.request<GetTermsOfServiceDocumentResponse>("POST", "/legalEntities/{id}/termsOfService", {
      pathParams: { id },
      body,
    });
  }

  /** Accept Terms of Service. `PATCH /legalEntities/{id}/termsOfService/{termsofservicedocumentid}` */
  acceptTermsOfService(
    id: string,
    termsofservicedocumentid: string,
    body: AcceptTermsOfServiceRequest
  ): Promise<AcceptTermsOfServiceResponse> {
    return this.request<AcceptTermsOfServiceResponse>(
      "PATCH",
      "/legalEntities/{id}/termsOfService/{termsofservicedocumentid}",
      { pathParams: { id, termsofservicedocumentid }, body }
    );
  }

  /** Get Terms of Service information for a legal entity. `GET /legalEntities/{id}/termsOfServiceAcceptanceInfos` */
  getTermsOfServiceInformationForLegalEntity(id: string): Promise<GetTermsOfServiceAcceptanceInfosResponse> {
    return this.request<GetTermsOfServiceAcceptanceInfosResponse>(
      "GET",
      "/legalEntities/{id}/termsOfServiceAcceptanceInfos",
      { pathParams: { id } }
    );
  }

  /** Get Terms of Service status. `GET /legalEntities/{id}/termsOfServiceStatus` */
  getTermsOfServiceStatus(id: string): Promise<CalculateTermsOfServiceStatusResponse> {
    return this.request<CalculateTermsOfServiceStatusResponse>("GET", "/legalEntities/{id}/termsOfServiceStatus", {
      pathParams: { id },
    });
  }

  /** Get a list of hosted onboarding page themes. `GET /themes` */
  listHostedOnboardingPageThemes(): Promise<OnboardingThemes> {
    return this.request<OnboardingThemes>("GET", "/themes");
  }

  /** Get an onboarding link theme. `GET /themes/{id}` */
  getOnboardingLinkTheme(id: string): Promise<OnboardingTheme> {
    return this.request<OnboardingTheme>("GET", "/themes/{id}", { pathParams: { id } });
  }

  /** Create a transfer instrument. `POST /transferInstruments` */
  createTransferInstrument(body: TransferInstrumentInfo, requestedVerificationCode?: string): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("POST", "/transferInstruments", {
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }

  /** Delete a transfer instrument. `DELETE /transferInstruments/{id}` */
  deleteTransferInstrument(id: string): Promise<void> {
    return this.request<void>("DELETE", "/transferInstruments/{id}", { pathParams: { id } });
  }

  /** Get a transfer instrument. `GET /transferInstruments/{id}` */
  getTransferInstrument(id: string): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("GET", "/transferInstruments/{id}", { pathParams: { id } });
  }

  /** Update a transfer instrument. `PATCH /transferInstruments/{id}` */
  updateTransferInstrument(
    id: string,
    body: TransferInstrumentInfo,
    requestedVerificationCode?: string
  ): Promise<TransferInstrument> {
    return this.request<TransferInstrument>("PATCH", "/transferInstruments/{id}", {
      pathParams: { id },
      body,
      headers: { "x-requested-verification-code": requestedVerificationCode },
    });
  }
}

export function createClient(config: SDKConfig = {}): LegalEntityClient {
  return new LegalEntityClient(config);
}
