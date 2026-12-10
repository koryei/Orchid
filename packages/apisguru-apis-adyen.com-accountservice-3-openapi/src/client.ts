/**
 * Zero-dependency TypeScript SDK for the Adyen Account API (v3).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AccountServiceClient}. */
export interface AccountServiceClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AccountApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AccountApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Account/v3";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Payout schedule values accepted by the account endpoints. */
export type PayoutSchedule =
  | "BIWEEKLY_ON_1ST_AND_15TH_AT_MIDNIGHT"
  | "DAILY"
  | "DAILY_AU"
  | "DAILY_EU"
  | "DAILY_SG"
  | "DAILY_US"
  | "HOLD"
  | "MONTHLY"
  | "WEEKLY"
  | "WEEKLY_MON_TO_FRI_AU"
  | "WEEKLY_MON_TO_FRI_EU"
  | "WEEKLY_MON_TO_FRI_US"
  | "WEEKLY_ON_TUE_FRI_MIDNIGHT"
  | "WEEKLY_SUN_TO_THU_AU"
  | "WEEKLY_SUN_TO_THU_US";

/** Account holder state types accepted by `/updateAccountHolderState`. */
export type AccountStateType =
  | "LimitedPayout"
  | "LimitedProcessing"
  | "LimitlessPayout"
  | "LimitlessProcessing"
  | "Payout"
  | "Processing";

/** Legal entity of an account holder. */
export type LegalEntity = "Business" | "Individual" | "NonProfit";

/** Status of an account or account holder. */
export type AccountStatus = "Active" | "Closed" | "Inactive" | "Suspended";

export interface ViasAddress extends JsonObject {
  country: string;
  city?: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
}

export interface ViasName extends JsonObject {
  firstName?: string;
  gender?: "MALE" | "FEMALE" | "UNKNOWN";
  infix?: string;
  lastName?: string;
}

export interface ViasPhoneNumber extends JsonObject {
  phoneCountryCode?: string;
  phoneNumber?: string;
  phoneType?: "Fax" | "Landline" | "Mobile" | "SIP";
}

export interface PersonalDocumentData extends JsonObject {
  type: "DRIVINGLICENSE" | "ID" | "PASSPORT" | "SOCIALSECURITY" | "VISA";
  expirationDate?: string;
  issuerCountry?: string;
  issuerState?: string;
  number?: string;
}

export interface PersonalDocumentDataWrapper extends JsonObject {
  PersonalDocumentData?: PersonalDocumentData;
}

export interface ViasPersonalData extends JsonObject {
  dateOfBirth?: string;
  documentData?: PersonalDocumentDataWrapper[];
  idNumber?: string;
  nationality?: string;
}

export interface IndividualDetails extends JsonObject {
  name?: ViasName;
  personalData?: ViasPersonalData;
}

export interface BankAccountDetail extends JsonObject {
  accountNumber?: string;
  accountType?: string;
  bankAccountName?: string;
  bankAccountUUID?: string;
  bankBicSwift?: string;
  bankCity?: string;
  bankCode?: string;
  bankName?: string;
  branchCode?: string;
  checkCode?: string;
  countryCode?: string;
  currencyCode?: string;
  iban?: string;
  ownerCity?: string;
  ownerCountryCode?: string;
  ownerDateOfBirth?: string;
  ownerHouseNumberOrName?: string;
  ownerName?: string;
  ownerNationality?: string;
  ownerPostalCode?: string;
  ownerState?: string;
  ownerStreet?: string;
  primaryAccount?: boolean;
  taxId?: string;
  urlForVerification?: string;
}

export interface BankAccountDetailWrapper extends JsonObject {
  BankAccountDetail?: BankAccountDetail;
}

export interface ShareholderContact extends JsonObject {
  address?: ViasAddress;
  email?: string;
  fullPhoneNumber?: string;
  jobTitle?: string;
  name?: ViasName;
  personalData?: ViasPersonalData;
  phoneNumber?: ViasPhoneNumber;
  shareholderCode?: string;
  shareholderType?: "Controller" | "Owner" | "Signatory";
  webAddress?: string;
}

export interface ShareholderContactWrapper extends JsonObject {
  ShareholderContact?: ShareholderContact;
}

export interface SignatoryContact extends JsonObject {
  address?: ViasAddress;
  email?: string;
  fullPhoneNumber?: string;
  jobTitle?: string;
  name?: ViasName;
  personalData?: ViasPersonalData;
  phoneNumber?: ViasPhoneNumber;
  signatoryCode?: string;
  signatoryReference?: string;
  webAddress?: string;
}

export interface SignatoryContactWrapper extends JsonObject {
  SignatoryContact?: SignatoryContact;
}

export interface UltimateParentCompanyBusinessDetails extends JsonObject {
  legalBusinessName?: string;
  registrationNumber?: string;
  stockExchange?: string;
  stockNumber?: string;
  stockTicker?: string;
}

export interface UltimateParentCompany extends JsonObject {
  address?: ViasAddress;
  businessDetails?: UltimateParentCompanyBusinessDetails;
  ultimateParentCompanyCode?: string;
}

export interface UltimateParentCompanyWrapper extends JsonObject {
  UltimateParentCompany?: UltimateParentCompany;
}

export interface BusinessDetails extends JsonObject {
  doingBusinessAs?: string;
  legalBusinessName?: string;
  listedUltimateParentCompany?: UltimateParentCompanyWrapper[];
  shareholders?: ShareholderContactWrapper[];
  signatories?: SignatoryContactWrapper[];
  taxId?: string;
}

export interface AccountHolderDetails extends JsonObject {
  address?: ViasAddress;
  bankAccountDetails?: BankAccountDetailWrapper[];
  businessDetails?: BusinessDetails;
  email?: string;
  fullPhoneNumber?: string;
  individualDetails?: IndividualDetails;
  lastReviewDate?: string;
  merchantCategoryCode?: string;
  metadata?: Record<string, string>;
  principalBusinessAddress?: ViasAddress;
  webAddress?: string;
}

export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

export interface AccountPayoutState extends JsonObject {
  allowPayout?: boolean;
  disableReason?: string;
  disabled?: boolean;
  payoutLimit?: Amount;
  tierNumber?: number;
}

export interface AccountProcessingState extends JsonObject {
  disableReason?: string;
  disabled?: boolean;
  processedFrom?: Amount;
  processedTo?: Amount;
  tierNumber?: number;
}

export interface AccountEvent extends JsonObject {
  event?: "InactivateAccount" | "RefundNotPaidOutTransfers";
  executionDate?: string;
  reason?: string;
}

export interface AccountEventWrapper extends JsonObject {
  AccountEvent?: AccountEvent;
}

export interface AccountHolderStatus extends JsonObject {
  status: AccountStatus;
  events?: AccountEventWrapper[];
  payoutState?: AccountPayoutState;
  processingState?: AccountProcessingState;
  statusReason?: string;
}

export interface PayoutScheduleResponse extends JsonObject {
  nextScheduledPayout?: string;
  schedule?: PayoutSchedule;
}

export interface Account extends JsonObject {
  accountCode?: string;
  beneficiaryAccount?: string;
  beneficiaryMerchantReference?: string;
  payoutSchedule?: PayoutScheduleResponse;
}

export interface AccountWrapper extends JsonObject {
  Account?: Account;
}

export interface UpdatePayoutScheduleRequest extends JsonObject {
  schedule: PayoutSchedule;
  action?: "CLOSE" | "NOTHING" | "UPDATE";
  reason?: string;
}

export interface DocumentDetail extends JsonObject {
  documentType:
    | "BANK_STATEMENT"
    | "BSN"
    | "DRIVING_LICENCE"
    | "DRIVING_LICENCE_BACK"
    | "DRIVING_LICENCE_FRONT"
    | "ID_CARD"
    | "ID_CARD_BACK"
    | "ID_CARD_FRONT"
    | "PASSPORT"
    | "PROOF_OF_RESIDENCY"
    | "SSN";
  accountHolderCode?: string;
  bankAccountUUID?: string;
  description?: string;
  filename?: string;
  shareholderCode?: string;
  signatoryCode?: string;
}

export interface LegalArrangementRequest extends JsonObject {
  legalArrangementCode: string;
  legalArrangementEntityCodes?: string[];
}

export interface LegalArrangementRequestWrapper extends JsonObject {
  LegalArrangementRequest?: LegalArrangementRequest;
}

export interface GenericResponse extends JsonObject {
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface ErrorFieldType extends JsonObject {
  errorCode?: number;
  errorDescription?: string;
  fieldType?: JsonObject;
}

export interface ErrorFieldTypeWrapper extends JsonObject {
  ErrorFieldType?: ErrorFieldType;
}

export interface FieldType extends JsonObject {
  field?: string;
  fieldName?: string;
  shareholderCode?: string;
}

export interface FieldTypeWrapper extends JsonObject {
  FieldType?: FieldType;
}

export interface KYCCheckSummary extends JsonObject {
  code: number;
  description?: string;
}

export interface KYCCheckStatusData extends JsonObject {
  type:
    | "BANK_ACCOUNT_VERIFICATION"
    | "CARD_VERIFICATION"
    | "COMPANY_VERIFICATION"
    | "IDENTITY_VERIFICATION"
    | "LEGAL_ARRANGEMENT_VERIFICATION"
    | "NONPROFIT_VERIFICATION"
    | "PASSPORT_VERIFICATION"
    | "PAYOUT_METHOD_VERIFICATION"
    | "PCI_VERIFICATION";
  status:
    | "AWAITING_DATA"
    | "DATA_PROVIDED"
    | "FAILED"
    | "INVALID_DATA"
    | "PASSED"
    | "PENDING"
    | "PENDING_REVIEW"
    | "RETRY_LIMIT_REACHED"
    | "UNCHECKED";
  requiredFields?: string[];
  summary?: KYCCheckSummary;
}

export interface KYCCheckResult extends JsonObject {
  checks?: KYCCheckStatusData[];
}

export interface KYCBankAccountCheckResult extends JsonObject {
  bankAccountUUID?: string;
  checks?: KYCCheckStatusData[];
}

export interface KYCShareholderCheckResult extends JsonObject {
  shareholderCode?: string;
  checks?: KYCCheckStatusData[];
}

export interface KYCSignatoryCheckResult extends JsonObject {
  signatoryCode?: string;
  checks?: KYCCheckStatusData[];
}

export interface KYCVerificationResult extends JsonObject {
  accountHolder?: KYCCheckResult;
  bankAccounts?: KYCBankAccountCheckResult[];
  shareholders?: KYCShareholderCheckResult[];
  signatories?: KYCSignatoryCheckResult[];
}

export interface ServiceError extends JsonObject {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface CloseAccountRequest extends JsonObject {
  accountCode: string;
}

export interface CloseAccountHolderRequest extends JsonObject {
  accountHolderCode: string;
}

export interface CreateAccountRequest extends JsonObject {
  accountHolderCode: string;
  payoutSchedule?: PayoutSchedule;
  payoutScheduleReason?: string;
}

export interface CreateAccountHolderRequest extends JsonObject {
  accountHolderCode: string;
  legalEntity: LegalEntity;
  accountHolderDetails: AccountHolderDetails;
  createDefaultAccount?: boolean;
  processingTier?: number;
}

export interface DeleteBankAccountRequest extends JsonObject {
  accountHolderCode: string;
  bankAccountUUIDs: string[];
}

export interface DeleteLegalArrangementRequest extends JsonObject {
  accountHolderCode: string;
  legalArrangements: LegalArrangementRequestWrapper[];
}

export interface DeleteShareholderRequest extends JsonObject {
  accountHolderCode: string;
  shareholderCodes: string[];
}

export interface DeleteSignatoriesRequest extends JsonObject {
  accountHolderCode: string;
  signatoryCodes: string[];
}

export interface GetAccountHolderRequest extends JsonObject {
  accountCode?: string;
  accountHolderCode?: string;
}

export interface GetTaxFormRequest extends JsonObject {
  accountHolderCode: string;
  formType: string;
  year: number;
}

export interface GetUploadedDocumentsRequest extends JsonObject {
  accountHolderCode: string;
  bankAccountUUID?: string;
  shareholderCode?: string;
}

export interface SuspendAccountHolderRequest extends JsonObject {
  accountHolderCode: string;
}

export interface UnSuspendAccountHolderRequest extends JsonObject {
  accountHolderCode: string;
}

export interface UpdateAccountRequest extends JsonObject {
  accountCode: string;
  payoutSchedule: UpdatePayoutScheduleRequest;
}

export interface UpdateAccountHolderRequest extends JsonObject {
  accountHolderCode: string;
  accountHolderDetails?: AccountHolderDetails;
  processingTier?: number;
}

export interface UpdateAccountHolderStateRequest extends JsonObject {
  accountHolderCode: string;
  stateType: AccountStateType;
  disable: boolean;
  reason?: string;
}

export interface UploadDocumentRequest extends JsonObject {
  documentDetail: DocumentDetail;
  documentContent: string;
  accountHolderCode?: string;
  bankAccountUUID?: string;
  shareholderCode?: string;
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export interface CloseAccountResponse extends GenericResponse {
  status?: AccountStatus;
}

export interface CloseAccountHolderResponse extends GenericResponse {
  accountHolderStatus?: AccountHolderStatus;
}

export interface CreateAccountResponse extends GenericResponse {
  accountCode?: string;
  accountHolderCode?: string;
  payoutSchedule?: PayoutScheduleResponse;
  status?: AccountStatus;
}

export interface CreateAccountHolderResponse extends GenericResponse {
  accountCode?: string;
  accountHolderCode?: string;
  accountHolderDetails?: AccountHolderDetails;
  accountHolderStatus?: AccountHolderStatus;
  invalidFields?: ErrorFieldTypeWrapper[];
  legalEntity?: LegalEntity;
  verification?: KYCVerificationResult;
}

export interface GetAccountHolderResponse extends GenericResponse {
  accountHolderCode?: string;
  accountHolderDetails?: AccountHolderDetails;
  accountHolderStatus?: AccountHolderStatus;
  accounts?: AccountWrapper[];
  legalEntity?: LegalEntity;
  verification?: KYCVerificationResult;
}

export interface GetAccountHolderStatusResponse extends GenericResponse {
  accountHolderCode?: string;
  accountHolderStatus?: AccountHolderStatus;
}

export interface GetTaxFormResponse extends GenericResponse {
  content?: string;
  contentType?: string;
}

export interface GetUploadedDocumentsResponse extends GenericResponse {
  documentDetails?: JsonObject[];
}

export interface SuspendAccountHolderResponse extends GenericResponse {
  accountHolderStatus?: AccountHolderStatus;
}

export interface UnSuspendAccountHolderResponse extends GenericResponse {
  accountHolderStatus?: AccountHolderStatus;
}

export interface UpdateAccountResponse extends GenericResponse {
  accountCode: string;
  payoutSchedule?: PayoutScheduleResponse;
}

export interface UpdateAccountHolderResponse extends GenericResponse {
  accountHolderCode?: string;
  accountHolderDetails?: AccountHolderDetails;
  accountHolderStatus?: AccountHolderStatus;
  invalidFields?: ErrorFieldTypeWrapper[];
  updatedFields?: FieldTypeWrapper[];
  verification?: KYCVerificationResult;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/closeAccount", operationId: "post-closeAccount" },
  { method: "POST", path: "/closeAccountHolder", operationId: "post-closeAccountHolder" },
  { method: "POST", path: "/createAccount", operationId: "post-createAccount" },
  { method: "POST", path: "/createAccountHolder", operationId: "post-createAccountHolder" },
  { method: "POST", path: "/deleteBankAccounts", operationId: "post-deleteBankAccounts" },
  { method: "POST", path: "/deleteLegalArrangements", operationId: "post-deleteLegalArrangements" },
  { method: "POST", path: "/deleteShareholders", operationId: "post-deleteShareholders" },
  { method: "POST", path: "/deleteSignatories", operationId: "post-deleteSignatories" },
  { method: "POST", path: "/getAccountHolder", operationId: "post-getAccountHolder" },
  { method: "POST", path: "/getTaxForm", operationId: "post-getTaxForm" },
  { method: "POST", path: "/getUploadedDocuments", operationId: "post-getUploadedDocuments" },
  { method: "POST", path: "/suspendAccountHolder", operationId: "post-suspendAccountHolder" },
  { method: "POST", path: "/unSuspendAccountHolder", operationId: "post-unSuspendAccountHolder" },
  { method: "POST", path: "/updateAccount", operationId: "post-updateAccount" },
  { method: "POST", path: "/updateAccountHolder", operationId: "post-updateAccountHolder" },
  {
    method: "POST",
    path: "/updateAccountHolderState",
    operationId: "post-updateAccountHolderState",
  },
  { method: "POST", path: "/uploadDocument", operationId: "post-uploadDocument" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Adyen Account API v3.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class AccountServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AccountServiceClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AccountApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof AccountApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  closeAccount(body: CloseAccountRequest, options?: RequestOptions): Promise<CloseAccountResponse> {
    return this.request<CloseAccountResponse>("POST", "/closeAccount", body, options);
  }

  closeAccountHolder(
    body: CloseAccountHolderRequest,
    options?: RequestOptions
  ): Promise<CloseAccountHolderResponse> {
    return this.request<CloseAccountHolderResponse>("POST", "/closeAccountHolder", body, options);
  }

  createAccount(body: CreateAccountRequest, options?: RequestOptions): Promise<CreateAccountResponse> {
    return this.request<CreateAccountResponse>("POST", "/createAccount", body, options);
  }

  createAccountHolder(
    body: CreateAccountHolderRequest,
    options?: RequestOptions
  ): Promise<CreateAccountHolderResponse> {
    return this.request<CreateAccountHolderResponse>("POST", "/createAccountHolder", body, options);
  }

  deleteBankAccounts(
    body: DeleteBankAccountRequest,
    options?: RequestOptions
  ): Promise<GenericResponse> {
    return this.request<GenericResponse>("POST", "/deleteBankAccounts", body, options);
  }

  deleteLegalArrangements(
    body: DeleteLegalArrangementRequest,
    options?: RequestOptions
  ): Promise<GenericResponse> {
    return this.request<GenericResponse>("POST", "/deleteLegalArrangements", body, options);
  }

  deleteShareholders(
    body: DeleteShareholderRequest,
    options?: RequestOptions
  ): Promise<GenericResponse> {
    return this.request<GenericResponse>("POST", "/deleteShareholders", body, options);
  }

  deleteSignatories(
    body: DeleteSignatoriesRequest,
    options?: RequestOptions
  ): Promise<GenericResponse> {
    return this.request<GenericResponse>("POST", "/deleteSignatories", body, options);
  }

  getAccountHolder(
    body: GetAccountHolderRequest,
    options?: RequestOptions
  ): Promise<GetAccountHolderResponse> {
    return this.request<GetAccountHolderResponse>("POST", "/getAccountHolder", body, options);
  }

  getTaxForm(body: GetTaxFormRequest, options?: RequestOptions): Promise<GetTaxFormResponse> {
    return this.request<GetTaxFormResponse>("POST", "/getTaxForm", body, options);
  }

  getUploadedDocuments(
    body: GetUploadedDocumentsRequest,
    options?: RequestOptions
  ): Promise<GetUploadedDocumentsResponse> {
    return this.request<GetUploadedDocumentsResponse>("POST", "/getUploadedDocuments", body, options);
  }

  suspendAccountHolder(
    body: SuspendAccountHolderRequest,
    options?: RequestOptions
  ): Promise<SuspendAccountHolderResponse> {
    return this.request<SuspendAccountHolderResponse>("POST", "/suspendAccountHolder", body, options);
  }

  unSuspendAccountHolder(
    body: UnSuspendAccountHolderRequest,
    options?: RequestOptions
  ): Promise<UnSuspendAccountHolderResponse> {
    return this.request<UnSuspendAccountHolderResponse>(
      "POST",
      "/unSuspendAccountHolder",
      body,
      options
    );
  }

  updateAccount(body: UpdateAccountRequest, options?: RequestOptions): Promise<UpdateAccountResponse> {
    return this.request<UpdateAccountResponse>("POST", "/updateAccount", body, options);
  }

  updateAccountHolder(
    body: UpdateAccountHolderRequest,
    options?: RequestOptions
  ): Promise<UpdateAccountHolderResponse> {
    return this.request<UpdateAccountHolderResponse>("POST", "/updateAccountHolder", body, options);
  }

  updateAccountHolderState(
    body: UpdateAccountHolderStateRequest,
    options?: RequestOptions
  ): Promise<GetAccountHolderStatusResponse> {
    return this.request<GetAccountHolderStatusResponse>(
      "POST",
      "/updateAccountHolderState",
      body,
      options
    );
  }

  uploadDocument(
    body: UploadDocumentRequest,
    options?: RequestOptions
  ): Promise<UpdateAccountHolderResponse> {
    return this.request<UpdateAccountHolderResponse>("POST", "/uploadDocument", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AccountServiceClientConfig = {}): AccountServiceClient {
  return new AccountServiceClient(config);
}
