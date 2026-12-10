/**
 * Zero-dependency TypeScript SDK for the Credas PI identity verification API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Address {
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  city?: string;
  country?: string;
  county?: string;
  postcode?: string;
}

export interface Person {
  forename?: string;
  middleName?: string;
  surname?: string;
  dateOfBirth?: string;
}

export interface BankAccountDetails {
  sortcode?: string;
  accountNumber?: string;
}

export interface BankAccountVerificationRequest {
  accountDetails: BankAccountDetails;
  address: Address;
  person: Person;
  regEntryId: string;
}

export interface BankAccountVerificationResponse {
  Address1?: string | null;
  City?: string | null;
  Forename?: string | null;
  MiddleName?: string | null;
  PostCode?: string | null;
  Surname?: string | null;
  accountNumber?: string;
  accountNumberValidation?: number;
  accountNumberValidationText?: string;
  accountStatus?: number;
  accountStatusText?: string;
  accountValid?: boolean;
  addressValidation?: number;
  addressValidationText?: string;
  checkDate?: string;
  checkId?: string;
  checkStatus?: number;
  error?: boolean;
  hasBeenOverridden?: boolean;
  nameValidation?: number;
  nameValidationText?: string;
  referenceId?: string;
  sortcode?: string;
  sortcodeValidation?: number;
  sortcodeValidationText?: string;
}

export interface SignificantPerson {
  forename?: string;
  id?: string;
  regEntryId?: string | null;
  surname?: string;
}

export interface CompanyDetail {
  addressLine1?: string | null;
  companyName?: string;
  companyNumber?: string;
  dateOfRegistration?: string;
  duplicate?: boolean;
  id?: string;
  locality?: string | null;
  postCode?: string | null;
  region?: string | null;
  significantParentCompanies?: CompanyDetail[] | null;
  significantPeople?: SignificantPerson[] | null;
}

export interface StatusCheckRequest {
  address: Address;
  person: Person;
  regEntryId: string;
}

export interface CcjResult {
  address1?: string | null;
  address2?: string | null;
  address3?: string | null;
  address4?: string | null;
  address5?: string | null;
  amount?: string;
  caseNumber?: string;
  courtName?: string;
  dateEnd?: string;
  dob?: string;
  judgementDate?: string;
  judgementType?: number;
  judgementTypeText?: string;
  name?: string;
  postcode?: string;
}

export interface CompanyAppointment {
  address?: string;
  appointmentDate?: string;
  appointmentType?: string;
  dob?: string;
  name?: string;
  nationality?: string;
  occupation?: string;
  title?: string;
}

export interface CompanyDirectorResult {
  companyAppointments?: CompanyAppointment[];
  companyName?: string;
  companyRegNo?: string;
  dateAppointed?: string;
  matchType?: number;
  matchTypeText?: string;
  registeredOffice?: string;
}

export interface InsolvencyAddress {
  address1?: string | null;
  address2?: string | null;
  address3?: string | null;
  address4?: string | null;
  address5?: string | null;
  dps?: string | null;
  isEmpty?: boolean;
  postcode?: string | null;
}

export interface InsolvencyResult {
  address?: InsolvencyAddress;
  aliases?: string;
  assetTotal?: string;
  caseNo?: string;
  caseType?: string;
  court?: string;
  debtTotal?: string;
  description?: string;
  dob?: string;
  name?: string;
  occupation?: string;
  presentationDate?: string;
  previousAddress?: InsolvencyAddress | null;
  serviceOffice?: string;
  startDate?: string;
  status?: string;
  telephoneNumber?: string;
  tradingNames?: string;
  type?: number;
  typeText?: string;
}

export interface StatusCheck {
  address?: Address | null;
  ccj?: CcjResult[];
  checkDate?: string;
  companyDirector?: CompanyDirectorResult[];
  hasBeenOverridden?: boolean;
  insolvency?: InsolvencyResult[];
  person?: Person | null;
  status?: number;
}

export interface KeyValueItem {
  key?: string;
  value?: string;
}

export interface AddDataCheckRequest {
  checkType: number;
  currentAddress: Address;
  person: Person;
  regEntryId: string;
}

export interface AddDataCheckResponse {
  id: string;
  regCode: string;
}

export interface AddIdDocumentImageRequest {
  documentParameters?: KeyValueItem[];
  documentType: number;
  imageData: string;
  registrationId: string;
}

export interface AddIdDocumentImageResponse {
  documentStatus: number;
  documentType: number;
  facialMatch: boolean;
  id: string;
  regCode: string;
}

export interface AddImageRequest {
  imageData: string;
  registrationId: string;
}

export interface AddSelfieImageResponse {
  livenessConfirmed: boolean;
}

export interface IdDocumentImageResponse {
  addressCity?: string | null;
  addressFull?: string | null;
  addressPostcode?: string | null;
  country?: string | null;
  countryCode?: string | null;
  dateCreated?: string;
  dateOfBirth?: string | null;
  description?: string;
  documentAnalysisResult?: number;
  documentNumber?: string | null;
  documentSide?: number;
  expiryDate?: string | null;
  facialMatch?: boolean;
  forename?: string | null;
  fullName?: string | null;
  hiResUrl?: string;
  id?: string;
  isUnderReview?: boolean;
  manuallyVerified?: boolean;
  middleName?: string | null;
  mrz1?: string | null;
  mrz2?: string | null;
  mrz3?: string | null;
  nameCheck?: boolean;
  nameCheckMethod?: number;
  nfcCheck?: boolean;
  nfcFacialUrl?: string | null;
  nfcReadStatus?: number;
  primaryScanId?: string | null;
  status?: number;
  surname?: string | null;
  url?: string;
}

export interface ImageUrlResponse {
  base64Data?: string | null;
  url?: string;
}

export interface LivenessImageResponse {
  description?: string;
  id?: string;
  url?: string;
}

export interface PropertyRegisterCheckRequest {
  address: Address;
  person: Person;
  regEntryId: string;
}

export interface PropertyRegisterCheckResponse {
  checkStatus?: number;
  hasBeenOverridden?: boolean;
  matchResult?: number;
  matchResultText?: string;
  propertyOwnership?: number;
  propertyOwnershipText?: string;
  titleNumber?: string;
}

export interface RegType {
  id?: string;
  name?: string;
}

export interface JourneyUrl {
  url?: string;
  validUntil?: string;
}

export interface ReturnUrls {
  returnUrl?: string;
}

export interface RegistrationSettings {
  capturePersonalDetails?: boolean;
  nameMatchRoutine?: number | null;
  requiredChecks?: number[] | null;
  skipEmailStep?: boolean;
}

export interface AddRegistrationRequest {
  diallingCode?: string;
  duplicateAcknowledgement?: boolean;
  emailAddress?: string;
  forename: string;
  middleName?: string;
  parameters?: KeyValueItem[];
  phoneNumber?: string;
  provideWebJourneyLink?: boolean;
  referenceId?: string;
  regTypeId: string;
  returnUrls?: ReturnUrls;
  sendEmail?: boolean;
  sendSms: boolean;
  settings?: RegistrationSettings;
  significantPersonId?: string | null;
  surname: string;
}

export interface AddRegistrationResponse {
  id: string;
  regCode: string;
  webJourneyUrl?: JourneyUrl;
}

export interface AddInstantRegistrationRequest {
  document: string;
  documentParameters?: KeyValueItem[];
  documentType: number;
  forename: string;
  middleName?: string;
  parameters?: KeyValueItem[];
  referenceId?: string;
  regTypeId: string;
  selfie?: string;
  significantPersonId?: string | null;
  surname: string;
}

export interface AddInstantRegistrationResponse {
  documentStatus: number;
  documentType: number;
  facialMatch: boolean;
  id: string;
  regCode: string;
}

export interface RegistrationComment {
  checkType?: number;
  comment?: string;
  dateCreated?: string;
  id?: string;
  name?: string;
  type?: number;
}

export interface DataCheckSourceSummary {
  address?: Address | null;
  dateCreated?: string;
  hasBeenOverridden?: boolean;
  hasPepSanctionsData?: boolean;
  label?: string;
  pepSanctionsData?: SanctionItem[] | null;
  person?: Person | null;
  remarks?: CheckRemark[];
  sourceType?: number;
  status?: number;
}

export interface CheckRemark {
  category?: number;
  description?: string;
}

export interface SanctionAddress {
  lines?: string[];
}

export interface SanctionPosition {
  country?: string;
  position?: string;
}

export interface SanctionDate {
  date?: string;
  day?: number;
  month?: number;
  type?: number;
  year?: number;
}

export interface SanctionItem {
  addresses?: SanctionAddress[];
  aliases?: string[] | null;
  fullName?: string;
  id?: string | null;
  positions?: SanctionPosition[];
  sanctionBodies?: string[] | null;
  sanctionDates?: SanctionDate[];
}

export interface IdDocumentSummary {
  addressCity?: string | null;
  addressFull?: string | null;
  addressPostcode?: string | null;
  country?: string | null;
  countryCode?: string | null;
  dateCreated?: string;
  dateOfBirth?: string | null;
  description?: string;
  documentAnalysisResult?: number;
  documentNumber?: string | null;
  documentSide?: number;
  expiryDate?: string | null;
  facialMatch?: boolean;
  forename?: string | null;
  fullName?: string | null;
  id?: string;
  isUnderReview?: boolean;
  manuallyVerified?: boolean;
  middleName?: string | null;
  mrz1?: string | null;
  mrz2?: string | null;
  mrz3?: string | null;
  nameCheck?: boolean;
  nameCheckMethod?: number;
  nfcCheck?: boolean;
  nfcReadStatus?: number;
  primaryScanId?: string | null;
  status?: number;
  surname?: string | null;
}

export interface IdVerification {
  checkStatus?: number;
  hasBeenOverridden?: boolean;
}

export interface PersonalDetails {
  address?: Address;
  dateOfBirth?: string;
  forename?: string;
  surname?: string;
}

export interface SettlementStatus {
  checkStatus?: number;
  hasBeenOverridden?: boolean;
  hasShareCodePdf?: boolean;
  shareCodeFacialMatchStatus?: number;
  shareCodeNameCheckStatus?: number;
}

export interface RegistrationSummary {
  Comments?: RegistrationComment[] | null;
  CreatedByAgencyUserEmail?: string | null;
  DITFDate?: string | null;
  DITFStatus?: number;
  IsExpired?: boolean;
  VerifiedInAppDate?: string | null;
  bankAccountChecks?: BankAccountVerificationResponse[];
  createdByAgencyUserId?: string | null;
  creditStatusCheck?: StatusCheck;
  customTermsAccepted?: boolean;
  customTermsAcceptedDateTime?: string | null;
  customTermsAcceptedVersion?: number | null;
  dataCheckResult?: number;
  dataCheckSources?: DataCheckSourceSummary[];
  dataChecksPerformed?: boolean;
  dateCompleted?: string | null;
  dateCreated?: string;
  email?: string;
  forename?: string;
  hasLivenessPerformed?: boolean;
  hasSelfie?: boolean;
  id?: string;
  idDocuments?: IdDocumentSummary[];
  idVerification?: IdVerification | null;
  isAgentLed?: boolean;
  livenessMethod?: number;
  livenessStatus?: number;
  livenessVerified?: boolean;
  middleName?: string | null;
  personalDetails?: PersonalDetails;
  phoneNumber?: string;
  proofOfOwnershipCheck?: PropertyRegisterCheckResponse;
  referenceId?: string;
  regCode?: string;
  regTypeId?: string;
  rightToRentCheck?: SettlementStatus | null;
  rightToWorkCheck?: SettlementStatus | null;
  rightToWorkDocumentsProvided?: number;
  safeHarbourVerifiedDate?: string | null;
  safeHarbourVerifiedStatus?: number;
  status?: number;
  surname?: string;
}

export interface PagedRegistrationSummary {
  registrationSummaries?: RegistrationSummary[];
  totalCount?: number;
}

export interface CheckSubmittedIdDocumentsResponse {
  checkCode?: number;
  message?: string;
}

export interface UpdateContactDetailsRequest {
  deliveryMethod?: number;
  diallingCode?: string;
  email?: string;
  forename: string;
  middleName?: string;
  phoneNumber?: string;
  surname: string;
}

export interface OverrideCheckStatusRequest {
  checkType: number;
  comment: string;
  status: number;
}

export interface UpdateRegistrationStatusRequest {
  status: number;
}

export interface SupportedIdDocument {
  name?: string;
  type?: number;
}

export interface GetReportViewByReferenceIdRequest {
  canChangeStatus?: boolean;
  canVerify?: boolean;
  referenceId: string;
  user?: string;
}

export interface GetReportViewByRegistrationIdRequest {
  canChangeStatus?: boolean;
  canVerify?: boolean;
  registrationId: string;
  user?: string;
}

export interface ReportViewItem {
  forename?: string;
  surname?: string;
  url?: string;
  validUntil?: string;
}

export interface GetReportViewResponse {
  results?: ReportViewItem[];
}

export interface GetWebVerificationsByReferenceIdRequest {
  referenceId: string;
  returnUrls?: ReturnUrls;
}

export interface GetWebVerificationsByRegistrationIdRequest {
  registrationId: string;
  returnUrls?: ReturnUrls;
}

export interface WebVerificationsItem {
  journeyUrl?: JourneyUrl;
}

export interface GetWebVerificationsResponse {
  results?: WebVerificationsItem[];
}

export interface PdfSectionsQuery {
  Comments?: boolean;
  ContactDetails?: boolean;
  StandardChecks?: boolean;
  PepSanctionChecks?: boolean;
  ProofOfOwnership?: boolean;
  BankAccountCheck?: boolean;
  CreditStatusCheck?: boolean;
  Liveness?: boolean;
  ExcludeSelfie?: boolean;
  ExcludeIDDocuments?: boolean;
  DIATFSection?: boolean;
}

export interface RegistrationSearchQuery {
  pageNum?: number;
  pageSize?: number;
  forename?: string;
  surname?: string;
  email?: string;
  dob?: string;
}

export interface ErrorResponse {
  details?: Record<string, unknown>;
  message?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/api/bank-accounts/verify", operationId: "Verify" },
  { method: "POST", path: "/api/companies", operationId: "SearchCompany" },
  { method: "GET", path: "/api/companies/{companyId}", operationId: "GetCompany" },
  { method: "POST", path: "/api/credit-status/perform", operationId: "CheckCreditStatus" },
  { method: "POST", path: "/api/datachecks", operationId: "AddDataCheck" },
  { method: "POST", path: "/api/images/id-document", operationId: "AddIdDocumentImage" },
  { method: "GET", path: "/api/images/id-document/{registrationId}", operationId: "GetIdDocumentImages" },
  { method: "POST", path: "/api/images/liveness", operationId: "AddLivenessImage" },
  {
    method: "GET",
    path: "/api/images/liveness-performed/{registrationId}",
    operationId: "GetLivenessPerformedImage",
  },
  { method: "GET", path: "/api/images/liveness/{registrationId}", operationId: "GetLivenessImage" },
  { method: "GET", path: "/api/images/scan-report-pdf/{scanId}", operationId: "GetScanReportPdf" },
  { method: "POST", path: "/api/images/selfie", operationId: "AddSelfieImage" },
  { method: "GET", path: "/api/images/selfie/{registrationId}", operationId: "GetSelfieImage" },
  { method: "POST", path: "/api/property-register", operationId: "AddPropertyRegisterCheck" },
  { method: "GET", path: "/api/property-register/{id}", operationId: "GetPropertyRegisterCheckResult" },
  { method: "GET", path: "/api/reg-types", operationId: "GetAll" },
  { method: "POST", path: "/api/registrations", operationId: "AddRegistration" },
  { method: "POST", path: "/api/registrations/instant", operationId: "AddInstantRegistration" },
  {
    method: "GET",
    path: "/api/registrations/referenceid/{referenceId}/summary",
    operationId: "GetRegistrationSummariesByReferenceId",
  },
  {
    method: "GET",
    path: "/api/registrations/regcode/{regCode}/summary",
    operationId: "GetRegistrationSummaryByRegCode",
  },
  { method: "GET", path: "/api/registrations/search", operationId: "GetRegistrationSearch" },
  {
    method: "GET",
    path: "/api/registrations/{id}/check-submitted-id-documents",
    operationId: "CheckSubmittedIdDocuments",
  },
  { method: "PUT", path: "/api/registrations/{id}/contact-details", operationId: "UpdateContactDetails" },
  { method: "PUT", path: "/api/registrations/{id}/override-check-status", operationId: "OverrideCheckStatus" },
  { method: "GET", path: "/api/registrations/{id}/pdf-export", operationId: "GetRegistrationPdfExport" },
  {
    method: "GET",
    path: "/api/registrations/{id}/pdf-export-sections",
    operationId: "registration_pdf_export_sections",
  },
  { method: "GET", path: "/api/registrations/{id}/pdf-settlement-status", operationId: "GetShareCodePdfExport" },
  { method: "POST", path: "/api/registrations/{id}/resend-invitation", operationId: "ResendInvitation" },
  { method: "GET", path: "/api/registrations/{id}/settings", operationId: "GetRegistrationSettings" },
  { method: "PUT", path: "/api/registrations/{id}/settings", operationId: "UpdateRegistrationSettings" },
  { method: "PUT", path: "/api/registrations/{id}/status", operationId: "UpdateRegistrationStatus" },
  { method: "GET", path: "/api/registrations/{id}/summary", operationId: "GetRegistrationSummary" },
  {
    method: "GET",
    path: "/api/registrations/{id}/supported-id-documents",
    operationId: "GetRegistrationSupportedIdDocuments",
  },
  { method: "POST", path: "/api/report-view/by-referenceid", operationId: "GetReportViewByReferenceId" },
  {
    method: "POST",
    path: "/api/report-view/by-registrationid",
    operationId: "GetReportViewByRegistrationId",
  },
  {
    method: "POST",
    path: "/api/web-verifications/by-referenceid",
    operationId: "GetWebVerificationsByReferenceId",
  },
  {
    method: "POST",
    path: "/api/web-verifications/by-registrationid",
    operationId: "GetWebVerificationsByRegistrationId",
  },
];

const DEFAULT_BASE_URL = "https://pi-api.credas.co.uk";

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
}

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue> = {}): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CredasClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey) {
        headers.set("apikey", sanitizeHeaderValue(this.apiKey));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase();
        const declaresJson = contentType.includes("json") || contentType === "";
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok && declaresJson) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            if (response.ok) {
              return text as T;
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private send<T>(method: string, path: string, body: unknown): Promise<T> {
    return this.request<T>(method, path, { body });
  }

  /** POST /api/bank-accounts/verify */
  verifyBankAccount(body: BankAccountVerificationRequest): Promise<BankAccountVerificationResponse> {
    return this.send("POST", "/api/bank-accounts/verify", body);
  }

  /** POST /api/companies */
  searchCompany(companyNumber?: string): Promise<CompanyDetail> {
    return this.request("POST", "/api/companies", { query: { companyNumber } });
  }

  /** GET /api/companies/{companyId} */
  getCompany(companyId: string): Promise<CompanyDetail> {
    return this.request("GET", `/api/companies/${encodePathSegment(companyId)}`);
  }

  /** POST /api/credit-status/perform */
  checkCreditStatus(body: StatusCheckRequest): Promise<StatusCheck> {
    return this.send("POST", "/api/credit-status/perform", body);
  }

  /** POST /api/datachecks */
  addDataCheck(body: AddDataCheckRequest): Promise<AddDataCheckResponse> {
    return this.send("POST", "/api/datachecks", body);
  }

  /** POST /api/images/id-document */
  addIdDocumentImage(body: AddIdDocumentImageRequest): Promise<AddIdDocumentImageResponse> {
    return this.send("POST", "/api/images/id-document", body);
  }

  /** GET /api/images/id-document/{registrationId} */
  getIdDocumentImages(registrationId: string): Promise<IdDocumentImageResponse[]> {
    return this.request("GET", `/api/images/id-document/${encodePathSegment(registrationId)}`);
  }

  /** POST /api/images/liveness */
  addLivenessImage(body: AddImageRequest): Promise<void> {
    return this.send("POST", "/api/images/liveness", body);
  }

  /** GET /api/images/liveness-performed/{registrationId} */
  getLivenessPerformedImage(registrationId: string): Promise<ImageUrlResponse> {
    return this.request("GET", `/api/images/liveness-performed/${encodePathSegment(registrationId)}`);
  }

  /** GET /api/images/liveness/{registrationId} */
  getLivenessImage(registrationId: string): Promise<LivenessImageResponse> {
    return this.request("GET", `/api/images/liveness/${encodePathSegment(registrationId)}`);
  }

  /** GET /api/images/scan-report-pdf/{scanId} */
  getScanReportPdf(scanId: string): Promise<string> {
    return this.request("GET", `/api/images/scan-report-pdf/${encodePathSegment(scanId)}`);
  }

  /** POST /api/images/selfie */
  addSelfieImage(body: AddImageRequest): Promise<AddSelfieImageResponse> {
    return this.send("POST", "/api/images/selfie", body);
  }

  /** GET /api/images/selfie/{registrationId} */
  getSelfieImage(registrationId: string): Promise<ImageUrlResponse> {
    return this.request("GET", `/api/images/selfie/${encodePathSegment(registrationId)}`);
  }

  /** POST /api/property-register */
  addPropertyRegisterCheck(body: PropertyRegisterCheckRequest): Promise<PropertyRegisterCheckResponse> {
    return this.send("POST", "/api/property-register", body);
  }

  /** GET /api/property-register/{id} */
  getPropertyRegisterCheckResult(id: string): Promise<PropertyRegisterCheckResponse> {
    return this.request("GET", `/api/property-register/${encodePathSegment(id)}`);
  }

  /** GET /api/reg-types */
  getAllRegTypes(): Promise<RegType[]> {
    return this.request("GET", "/api/reg-types");
  }

  /** POST /api/registrations */
  addRegistration(body: AddRegistrationRequest): Promise<AddRegistrationResponse> {
    return this.send("POST", "/api/registrations", body);
  }

  /** POST /api/registrations/instant */
  addInstantRegistration(body: AddInstantRegistrationRequest): Promise<AddInstantRegistrationResponse> {
    return this.send("POST", "/api/registrations/instant", body);
  }

  /** GET /api/registrations/referenceid/{referenceId}/summary */
  getRegistrationSummariesByReferenceId(referenceId: string): Promise<RegistrationSummary[]> {
    return this.request("GET", `/api/registrations/referenceid/${encodePathSegment(referenceId)}/summary`);
  }

  /** GET /api/registrations/regcode/{regCode}/summary */
  getRegistrationSummaryByRegCode(regCode: string): Promise<RegistrationSummary> {
    return this.request("GET", `/api/registrations/regcode/${encodePathSegment(regCode)}/summary`);
  }

  /** GET /api/registrations/search */
  getRegistrationSearch(query: RegistrationSearchQuery = {}): Promise<PagedRegistrationSummary> {
    return this.request("GET", "/api/registrations/search", {
      query: {
        pageNum: query.pageNum,
        pageSize: query.pageSize,
        forename: query.forename,
        surname: query.surname,
        email: query.email,
        dob: query.dob,
      },
    });
  }

  /** GET /api/registrations/{id}/check-submitted-id-documents */
  checkSubmittedIdDocuments(id: string): Promise<CheckSubmittedIdDocumentsResponse> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/check-submitted-id-documents`);
  }

  /** PUT /api/registrations/{id}/contact-details */
  updateContactDetails(id: string, body: UpdateContactDetailsRequest): Promise<void> {
    return this.send("PUT", `/api/registrations/${encodePathSegment(id)}/contact-details`, body);
  }

  /** PUT /api/registrations/{id}/override-check-status */
  overrideCheckStatus(id: string, body: OverrideCheckStatusRequest): Promise<void> {
    return this.send("PUT", `/api/registrations/${encodePathSegment(id)}/override-check-status`, body);
  }

  /** GET /api/registrations/{id}/pdf-export */
  getRegistrationPdfExport(id: string): Promise<string> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/pdf-export`);
  }

  /** GET /api/registrations/{id}/pdf-export-sections */
  getRegistrationPdfExportSections(id: string, query: PdfSectionsQuery = {}): Promise<string> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/pdf-export-sections`, {
      query: {
        Comments: query.Comments,
        ContactDetails: query.ContactDetails,
        StandardChecks: query.StandardChecks,
        PepSanctionChecks: query.PepSanctionChecks,
        ProofOfOwnership: query.ProofOfOwnership,
        BankAccountCheck: query.BankAccountCheck,
        CreditStatusCheck: query.CreditStatusCheck,
        Liveness: query.Liveness,
        ExcludeSelfie: query.ExcludeSelfie,
        ExcludeIDDocuments: query.ExcludeIDDocuments,
        DIATFSection: query.DIATFSection,
      },
    });
  }

  /** GET /api/registrations/{id}/pdf-settlement-status */
  getShareCodePdfExport(id: string): Promise<string> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/pdf-settlement-status`);
  }

  /** POST /api/registrations/{id}/resend-invitation */
  resendInvitation(id: string): Promise<void> {
    return this.request("POST", `/api/registrations/${encodePathSegment(id)}/resend-invitation`);
  }

  /** GET /api/registrations/{id}/settings */
  getRegistrationSettings(id: string): Promise<RegistrationSettings> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/settings`);
  }

  /** PUT /api/registrations/{id}/settings */
  updateRegistrationSettings(id: string, body: RegistrationSettings): Promise<void> {
    return this.send("PUT", `/api/registrations/${encodePathSegment(id)}/settings`, body);
  }

  /** PUT /api/registrations/{id}/status */
  updateRegistrationStatus(id: string, body: UpdateRegistrationStatusRequest): Promise<void> {
    return this.send("PUT", `/api/registrations/${encodePathSegment(id)}/status`, body);
  }

  /** GET /api/registrations/{id}/summary */
  getRegistrationSummary(id: string): Promise<RegistrationSummary> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/summary`);
  }

  /** GET /api/registrations/{id}/supported-id-documents */
  getRegistrationSupportedIdDocuments(id: string): Promise<SupportedIdDocument[]> {
    return this.request("GET", `/api/registrations/${encodePathSegment(id)}/supported-id-documents`);
  }

  /** POST /api/report-view/by-referenceid */
  getReportViewByReferenceId(body: GetReportViewByReferenceIdRequest): Promise<GetReportViewResponse> {
    return this.send("POST", "/api/report-view/by-referenceid", body);
  }

  /** POST /api/report-view/by-registrationid */
  getReportViewByRegistrationId(body: GetReportViewByRegistrationIdRequest): Promise<GetReportViewResponse> {
    return this.send("POST", "/api/report-view/by-registrationid", body);
  }

  /** POST /api/web-verifications/by-referenceid */
  getWebVerificationsByReferenceId(
    body: GetWebVerificationsByReferenceIdRequest
  ): Promise<GetWebVerificationsResponse> {
    return this.send("POST", "/api/web-verifications/by-referenceid", body);
  }

  /** POST /api/web-verifications/by-registrationid */
  getWebVerificationsByRegistrationId(
    body: GetWebVerificationsByRegistrationIdRequest
  ): Promise<GetWebVerificationsResponse> {
    return this.send("POST", "/api/web-verifications/by-registrationid", body);
  }
}

export function createClient(options: ClientOptions = {}): CredasClient {
  return new CredasClient(options);
}
