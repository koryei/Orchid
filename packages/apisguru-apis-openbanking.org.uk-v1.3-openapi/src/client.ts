/**
 * Zero-dependency TypeScript SDK for the Open Banking UK Open Data API v1.3.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Meta {
  Agreement: string;
  LastUpdated: string;
  License: string;
  TermsOfUse: string;
  TotalResults: number;
}

export interface OpenBankingResponse<T> {
  meta: Meta;
  data: T[];
}

export interface Address {
  BuildingNumberOrName?: string;
  Country: string;
  CountrySubDivision?: string;
  OptionalAddressField?: string;
  PostCode?: string;
  StreetName?: string;
  TownName?: string;
}

export interface GeographicLocation {
  Latitude: string;
  Longitude: string;
}

export interface Brand {
  TrademarkID: string;
  TrademarkIPOCode: "UK" | "EU";
}

export interface OrganisationName {
  LegalName: string;
}

export interface ParentOrganisation {
  BIC?: string;
  LEI?: string;
  OrganisationName: OrganisationName;
}

export interface Organisation {
  Brand: Brand;
  ParentOrganisation: ParentOrganisation;
}

export interface Atm {
  ATMID: string;
  ATMServices: string[];
  AccessibilityTypes?: string[];
  AdditionalATMServices?: string[];
  Address: Address;
  BranchIdentification?: string;
  Currency: string[];
  GeographicLocation: GeographicLocation;
  LocationCategory?: string;
  MinimumValueDispensed?: string;
  Organisation: Organisation;
  SiteID?: string;
  SiteName?: string;
  SupportedLanguages: string[];
}

export interface OpeningTime {
  ClosingTime: string;
  OpeningDay: string;
  OpeningTime: string;
  UnavailableFinishTime?: string;
  UnavailableStartTime?: string;
}

export interface AlternatePhone {
  AlternateTelephoneNumber?: string;
  AlternateTelephoneNumberDescription?: string;
}

export interface PlannedBranchClosure {
  EndDate?: string;
  StartDate?: string;
}

export interface Branch {
  ATMAtBranch: boolean;
  AccessibilityTypes?: string;
  Address: Address;
  AlternatePhone?: AlternatePhone[];
  ArrivalTime?: string;
  BranchDescription?: string;
  BranchFacilitiesName?: string[];
  BranchIdentification: string;
  BranchMediatedServiceName?: string[];
  BranchName?: string;
  BranchOtherFacilities?: string[];
  BranchOtherMediatedServices?: string[];
  BranchOtherSelfServices?: string[];
  BranchPhoto?: string;
  BranchSelfServeServiceName?: string[];
  BranchType: "Physical" | "Mobile";
  CustomerSegment: string[];
  DaysOfTheWeek?: string;
  DepartureTime?: string;
  FaxNumber?: string[];
  GeographicLocation?: GeographicLocation;
  OpeningTimes: OpeningTime[];
  Organisation: Organisation;
  ParkingLocation?: string;
  PlannedBranchClosure?: PlannedBranchClosure[];
  StopName?: string;
  TelephoneNumber: string;
}

export interface ProductDetail {
  [key: string]: unknown;
}

export interface CurrentAccount {
  AccessChannels: string[];
  Benefits: ProductDetail;
  CAPricing: ProductDetail[];
  CardNotes?: string;
  CardType: string[];
  CardWithdrawalLimit: string;
  ChequeBookAvailable: boolean;
  Contactless: boolean;
  CreditInterest: ProductDetail;
  CreditScoringPartOfAccountOpeningForGettingAnAccount: boolean;
  CreditScoringPartOfAccountOpeningForIDVerification?: boolean;
  CreditScoringPartOfAccountOpeningIDVerificationIsAHardOrSoftCreditScore?: string[];
  CreditScoringPartOfAccountOpeningIDVerificationText?: string[];
  CreditScoringPartOfAccountOpeningIsAHardOrSoftCreditScore?: string[];
  CreditScoringPartOfAccountOpeningText?: string;
  Currency: string[];
  Eligibility: ProductDetail;
  Feature?: ProductDetail[];
  FeesAndCharges: ProductDetail[];
  InternationalPaymentsSupported: boolean;
  MaximumMonthlyCharge?: string;
  MobileWallet?: string[];
  Organisation: Organisation;
  Overdraft?: ProductDetail[];
  OverdraftOffered: boolean;
  ProductDescription: string;
  ProductIdentifier: string;
  ProductName?: string;
  ProductSegment: string[];
  ProductType: "PCA" | "BCA";
  ProductURL: string[];
  TsandCs: string[];
}

export interface CommercialCreditCard {
  Benefits: ProductDetail;
  Description: string;
  Details: ProductDetail;
  Eligibility: ProductDetail;
  KeyFeatures: string;
  Organisation: Organisation;
  OtherKeyFeatures?: string;
  PaymentHoliday: boolean;
  PaymentHolidayDescription?: string;
  ProductIdentifier: string;
  ProductName: string;
  ProductSegment: string[];
  ProductType: "CommercialCreditCards";
  ProductURL: string[];
  TsandCs: string[];
}

export interface SmeLoan {
  ArrearsTreatment?: string;
  Benefits: ProductDetail;
  Currency: string[];
  CustomerAccessChannels: string[];
  Eligibility: ProductDetail;
  FeesAndCharges: ProductDetail[];
  LoanItem: ProductDetail[];
  MaximumLoanAmount: string;
  MaximumLoanTerm: number;
  MinimumLoanAmount: string;
  MinimumLoanTerm: number;
  Organisation: Organisation;
  PaymentHoliday?: boolean;
  ProductDescription: string;
  ProductIdentifier: string;
  ProductName: string;
  ProductSegment: string[];
  ProductTypeName: "FlexibleBusinessLoan" | "SmallBusinessLoan" | "SmeUnsecuredLoan";
  ProductURL: string[];
  TsandCs: string[];
}

export interface HeadResult {
  [key: string]: unknown;
}

export interface ConditionalRequestParams {
  /** Retrieve data only if modified since the given HTTP date. */
  ifModifiedSince?: string;
  /** Retrieve data only if the given Etag value does not match. */
  ifNoneMatch?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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
  { method: "GET", path: "/atms", operationId: "getAtms" },
  { method: "HEAD", path: "/atms", operationId: "headAtms" },
  { method: "GET", path: "/branches", operationId: "getBranches" },
  { method: "HEAD", path: "/branches", operationId: "headBranches" },
  { method: "GET", path: "/business-current-accounts", operationId: "getBusinessCurrentAccounts" },
  { method: "HEAD", path: "/business-current-accounts", operationId: "headBusinessCurrentAccounts" },
  { method: "GET", path: "/commercial-credit-cards", operationId: "getCommercialCreditCards" },
  { method: "HEAD", path: "/commercial-credit-cards", operationId: "headCommercialCreditCards" },
  { method: "GET", path: "/personal-current-accounts", operationId: "getPersonalCurrentAccounts" },
  { method: "HEAD", path: "/personal-current-accounts", operationId: "headPersonalCurrentAccounts" },
  { method: "GET", path: "/unsecured-sme-loans", operationId: "getUnsecuredSmeLoans" },
  { method: "HEAD", path: "/unsecured-sme-loans", operationId: "headUnsecuredSmeLoans" },
];

export const DEFAULT_BASE_URL =
  "https://developer.openbanking.org.uk/reference-implementation/open-banking/v1.3";

const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function buildUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.includes("..") || path.includes("\\")) {
    throw new Error(`Unsafe request path: ${path}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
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

export class OpenBankingClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    requestHeaders: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/prs.openbanking.opendata.v1.3+json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(requestHeaders)) {
        if (value !== undefined && value !== "") {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return (text.length === 0 ? {} : parsed) as T;
        }
        if (RETRYABLE_STATUSES.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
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
    throw new ApiError("Request failed", 0, undefined);
  }

  private conditionalHeaders(params: ConditionalRequestParams = {}): Record<string, string | undefined> {
    return { "If-Modified-Since": params.ifModifiedSince, "If-None-Match": params.ifNoneMatch };
  }

  /** GET /atms — list every ATM object. */
  getAtms(params: ConditionalRequestParams = {}): Promise<OpenBankingResponse<Atm>> {
    return this.request<OpenBankingResponse<Atm>>("GET", "/atms", this.conditionalHeaders(params));
  }

  /** HEAD /atms — header information for the ATM collection. */
  headAtms(params: ConditionalRequestParams = {}): Promise<HeadResult> {
    return this.request<HeadResult>("HEAD", "/atms", this.conditionalHeaders(params));
  }

  /** GET /branches — list every Branch object. */
  getBranches(params: ConditionalRequestParams = {}): Promise<OpenBankingResponse<Branch>> {
    return this.request<OpenBankingResponse<Branch>>("GET", "/branches", this.conditionalHeaders(params));
  }

  /** HEAD /branches — header information for the Branch collection. */
  headBranches(params: ConditionalRequestParams = {}): Promise<HeadResult> {
    return this.request<HeadResult>("HEAD", "/branches", this.conditionalHeaders(params));
  }

  /** GET /business-current-accounts — list every Business Current Account object. */
  getBusinessCurrentAccounts(
    params: ConditionalRequestParams = {}
  ): Promise<OpenBankingResponse<CurrentAccount>> {
    return this.request<OpenBankingResponse<CurrentAccount>>(
      "GET",
      "/business-current-accounts",
      this.conditionalHeaders(params)
    );
  }

  /** HEAD /business-current-accounts — header information for the BCA collection. */
  headBusinessCurrentAccounts(params: ConditionalRequestParams = {}): Promise<HeadResult> {
    return this.request<HeadResult>("HEAD", "/business-current-accounts", this.conditionalHeaders(params));
  }

  /** GET /commercial-credit-cards — list every Commercial Credit Card object. */
  getCommercialCreditCards(
    params: ConditionalRequestParams = {}
  ): Promise<OpenBankingResponse<CommercialCreditCard>> {
    return this.request<OpenBankingResponse<CommercialCreditCard>>(
      "GET",
      "/commercial-credit-cards",
      this.conditionalHeaders(params)
    );
  }

  /** HEAD /commercial-credit-cards — header information for the CCC collection. */
  headCommercialCreditCards(params: ConditionalRequestParams = {}): Promise<HeadResult> {
    return this.request<HeadResult>("HEAD", "/commercial-credit-cards", this.conditionalHeaders(params));
  }

  /** GET /personal-current-accounts — list every Personal Current Account object. */
  getPersonalCurrentAccounts(
    params: ConditionalRequestParams = {}
  ): Promise<OpenBankingResponse<CurrentAccount>> {
    return this.request<OpenBankingResponse<CurrentAccount>>(
      "GET",
      "/personal-current-accounts",
      this.conditionalHeaders(params)
    );
  }

  /** HEAD /personal-current-accounts — header information for the PCA collection. */
  headPersonalCurrentAccounts(params: ConditionalRequestParams = {}): Promise<HeadResult> {
    return this.request<HeadResult>("HEAD", "/personal-current-accounts", this.conditionalHeaders(params));
  }

  /** GET /unsecured-sme-loans — list every Unsecured SME Loan object. */
  getUnsecuredSmeLoans(params: ConditionalRequestParams = {}): Promise<OpenBankingResponse<SmeLoan>> {
    return this.request<OpenBankingResponse<SmeLoan>>(
      "GET",
      "/unsecured-sme-loans",
      this.conditionalHeaders(params)
    );
  }

  /** HEAD /unsecured-sme-loans — header information for the SME collection. */
  headUnsecuredSmeLoans(params: ConditionalRequestParams = {}): Promise<HeadResult> {
    return this.request<HeadResult>("HEAD", "/unsecured-sme-loans", this.conditionalHeaders(params));
  }
}

export function createClient(options: ClientOptions = {}): OpenBankingClient {
  return new OpenBankingClient(options);
}
