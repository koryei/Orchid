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
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", "/api/bank-accounts/verify", "Verify"],
  ["POST", "/api/companies", "SearchCompany"],
  ["GET", "/api/companies/{companyId}", "GetCompany"],
  ["POST", "/api/credit-status/perform", "CheckCreditStatus"],
  ["POST", "/api/datachecks", "AddDataCheck"],
  ["POST", "/api/images/id-document", "AddIdDocumentImage"],
  ["GET", "/api/images/id-document/{registrationId}", "GetIdDocumentImages"],
  ["POST", "/api/images/liveness", "AddLivenessImage"],
  ["GET", "/api/images/liveness-performed/{registrationId}", "GetLivenessPerformedImage"],
  ["GET", "/api/images/liveness/{registrationId}", "GetLivenessImage"],
  ["GET", "/api/images/scan-report-pdf/{scanId}", "GetScanReportPdf"],
  ["POST", "/api/images/selfie", "AddSelfieImage"],
  ["GET", "/api/images/selfie/{registrationId}", "GetSelfieImage"],
  ["POST", "/api/property-register", "AddPropertyRegisterCheck"],
  ["GET", "/api/property-register/{id}", "GetPropertyRegisterCheckResult"],
  ["GET", "/api/reg-types", "GetAll"],
  ["POST", "/api/registrations", "AddRegistration"],
  ["POST", "/api/registrations/instant", "AddInstantRegistration"],
  ["GET", "/api/registrations/referenceid/{referenceId}/summary", "GetRegistrationSummariesByReferenceId"],
  ["GET", "/api/registrations/regcode/{regCode}/summary", "GetRegistrationSummaryByRegCode"],
  ["GET", "/api/registrations/search", "GetRegistrationSearch"],
  ["GET", "/api/registrations/{id}/check-submitted-id-documents", "CheckSubmittedIdDocuments"],
  ["PUT", "/api/registrations/{id}/contact-details", "UpdateContactDetails"],
  ["PUT", "/api/registrations/{id}/override-check-status", "OverrideCheckStatus"],
  ["GET", "/api/registrations/{id}/pdf-export", "GetRegistrationPdfExport"],
  ["GET", "/api/registrations/{id}/pdf-export-sections", "registration_pdf_export_sections"],
  ["GET", "/api/registrations/{id}/pdf-settlement-status", "GetShareCodePdfExport"],
  ["POST", "/api/registrations/{id}/resend-invitation", "ResendInvitation"],
  ["GET", "/api/registrations/{id}/settings", "GetRegistrationSettings"],
  ["PUT", "/api/registrations/{id}/settings", "UpdateRegistrationSettings"],
  ["PUT", "/api/registrations/{id}/status", "UpdateRegistrationStatus"],
  ["GET", "/api/registrations/{id}/summary", "GetRegistrationSummary"],
  ["GET", "/api/registrations/{id}/supported-id-documents", "GetRegistrationSupportedIdDocuments"],
  ["POST", "/api/report-view/by-referenceid", "GetReportViewByReferenceId"],
  ["POST", "/api/report-view/by-registrationid", "GetReportViewByRegistrationId"],
  ["POST", "/api/web-verifications/by-referenceid", "GetWebVerificationsByReferenceId"],
  ["POST", "/api/web-verifications/by-registrationid", "GetWebVerificationsByRegistrationId"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BASE_URL = "https://pi-api.credas.co.uk";
const REG = "/api/registrations/";

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions {
  query?: object;
  body?: unknown;
}

const seg = (value: string | number): string => encodeURIComponent(String(value));

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function buildUrl(baseUrl: string, path: string, query: object = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query) as [string, QueryValue][]) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export class CredasClient {
  private readonly c: Required<ClientOptions>;

  constructor(options: ClientOptions = {}) {
    this.c = {
      baseUrl: options.baseUrl ?? BASE_URL,
      apiKey: options.apiKey ?? "",
      fetch: options.fetch ?? globalThis.fetch,
      headers: options.headers ?? {},
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 20,
      timeoutMs: options.timeoutMs ?? 15_000,
    };
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const { c } = this;
    const url = buildUrl(c.baseUrl, path, options.query);
    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(c.headers)) {
        headers.set(key, header(value));
      }
      if (c.apiKey) {
        headers.set("apikey", header(c.apiKey));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), c.timeoutMs);
      try {
        const response = await c.fetch(url, { method, headers, signal: controller.signal, body: payload });
        const text = await response.text();
        let parsed: unknown;
        if (text) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok && (response.headers.get("Content-Type") ?? "").toLowerCase().includes("json")) {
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
        const status = response.status;
        if ((status === 429 || (status >= 502 && status <= 504)) && attempt < c.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : c.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt >= c.maxRetries) {
          throw error;
        }
        await sleep(c.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private send<T>(method: string, path: string, body: unknown): Promise<T> {
    return this.request<T>(method, path, { body });
  }

  verifyBankAccount(body: BankAccountVerificationRequest): Promise<BankAccountVerificationResponse> {
    return this.send("POST", "/api/bank-accounts/verify", body);
  }

  searchCompany(companyNumber?: string): Promise<CompanyDetail> {
    return this.request("POST", "/api/companies", { query: { companyNumber } });
  }

  getCompany(companyId: string): Promise<CompanyDetail> {
    return this.request("GET", `/api/companies/${seg(companyId)}`);
  }

  checkCreditStatus(body: StatusCheckRequest): Promise<StatusCheck> {
    return this.send("POST", "/api/credit-status/perform", body);
  }

  addDataCheck(body: AddDataCheckRequest): Promise<AddDataCheckResponse> {
    return this.send("POST", "/api/datachecks", body);
  }

  addIdDocumentImage(body: AddIdDocumentImageRequest): Promise<AddIdDocumentImageResponse> {
    return this.send("POST", "/api/images/id-document", body);
  }

  getIdDocumentImages(registrationId: string): Promise<IdDocumentImageResponse[]> {
    return this.request("GET", `/api/images/id-document/${seg(registrationId)}`);
  }

  addLivenessImage(body: AddImageRequest): Promise<void> {
    return this.send("POST", "/api/images/liveness", body);
  }

  getLivenessPerformedImage(registrationId: string): Promise<ImageUrlResponse> {
    return this.request("GET", `/api/images/liveness-performed/${seg(registrationId)}`);
  }

  getLivenessImage(registrationId: string): Promise<LivenessImageResponse> {
    return this.request("GET", `/api/images/liveness/${seg(registrationId)}`);
  }

  getScanReportPdf(scanId: string): Promise<string> {
    return this.request("GET", `/api/images/scan-report-pdf/${seg(scanId)}`);
  }

  addSelfieImage(body: AddImageRequest): Promise<AddSelfieImageResponse> {
    return this.send("POST", "/api/images/selfie", body);
  }

  getSelfieImage(registrationId: string): Promise<ImageUrlResponse> {
    return this.request("GET", `/api/images/selfie/${seg(registrationId)}`);
  }

  addPropertyRegisterCheck(body: PropertyRegisterCheckRequest): Promise<PropertyRegisterCheckResponse> {
    return this.send("POST", "/api/property-register", body);
  }

  getPropertyRegisterCheckResult(id: string): Promise<PropertyRegisterCheckResponse> {
    return this.request("GET", `/api/property-register/${seg(id)}`);
  }

  getAllRegTypes(): Promise<RegType[]> {
    return this.request("GET", "/api/reg-types");
  }

  addRegistration(body: AddRegistrationRequest): Promise<AddRegistrationResponse> {
    return this.send("POST", "/api/registrations", body);
  }

  addInstantRegistration(body: AddInstantRegistrationRequest): Promise<AddInstantRegistrationResponse> {
    return this.send("POST", "/api/registrations/instant", body);
  }

  getRegistrationSummariesByReferenceId(referenceId: string): Promise<RegistrationSummary[]> {
    return this.request("GET", `${REG}referenceid/${seg(referenceId)}/summary`);
  }

  getRegistrationSummaryByRegCode(regCode: string): Promise<RegistrationSummary> {
    return this.request("GET", `${REG}regcode/${seg(regCode)}/summary`);
  }

  getRegistrationSearch(query: RegistrationSearchQuery = {}): Promise<PagedRegistrationSummary> {
    return this.request("GET", `${REG}search`, { query });
  }

  checkSubmittedIdDocuments(id: string): Promise<CheckSubmittedIdDocumentsResponse> {
    return this.request("GET", `${REG}${seg(id)}/check-submitted-id-documents`);
  }

  updateContactDetails(id: string, body: UpdateContactDetailsRequest): Promise<void> {
    return this.send("PUT", `${REG}${seg(id)}/contact-details`, body);
  }

  overrideCheckStatus(id: string, body: OverrideCheckStatusRequest): Promise<void> {
    return this.send("PUT", `${REG}${seg(id)}/override-check-status`, body);
  }

  getRegistrationPdfExport(id: string): Promise<string> {
    return this.request("GET", `${REG}${seg(id)}/pdf-export`);
  }

  getRegistrationPdfExportSections(id: string, query: PdfSectionsQuery = {}): Promise<string> {
    return this.request("GET", `${REG}${seg(id)}/pdf-export-sections`, { query });
  }

  getShareCodePdfExport(id: string): Promise<string> {
    return this.request("GET", `${REG}${seg(id)}/pdf-settlement-status`);
  }

  resendInvitation(id: string): Promise<void> {
    return this.request("POST", `${REG}${seg(id)}/resend-invitation`);
  }

  getRegistrationSettings(id: string): Promise<RegistrationSettings> {
    return this.request("GET", `${REG}${seg(id)}/settings`);
  }

  updateRegistrationSettings(id: string, body: RegistrationSettings): Promise<void> {
    return this.send("PUT", `${REG}${seg(id)}/settings`, body);
  }

  updateRegistrationStatus(id: string, body: UpdateRegistrationStatusRequest): Promise<void> {
    return this.send("PUT", `${REG}${seg(id)}/status`, body);
  }

  getRegistrationSummary(id: string): Promise<RegistrationSummary> {
    return this.request("GET", `${REG}${seg(id)}/summary`);
  }

  getRegistrationSupportedIdDocuments(id: string): Promise<SupportedIdDocument[]> {
    return this.request("GET", `${REG}${seg(id)}/supported-id-documents`);
  }

  getReportViewByReferenceId(body: GetReportViewByReferenceIdRequest): Promise<GetReportViewResponse> {
    return this.send("POST", "/api/report-view/by-referenceid", body);
  }

  getReportViewByRegistrationId(body: GetReportViewByRegistrationIdRequest): Promise<GetReportViewResponse> {
    return this.send("POST", "/api/report-view/by-registrationid", body);
  }

  getWebVerificationsByReferenceId(
    body: GetWebVerificationsByReferenceIdRequest
  ): Promise<GetWebVerificationsResponse> {
    return this.send("POST", "/api/web-verifications/by-referenceid", body);
  }

  getWebVerificationsByRegistrationId(
    body: GetWebVerificationsByRegistrationIdRequest
  ): Promise<GetWebVerificationsResponse> {
    return this.send("POST", "/api/web-verifications/by-registrationid", body);
  }
}

export function createClient(options: ClientOptions = {}): CredasClient {
  return new CredasClient(options);
}
