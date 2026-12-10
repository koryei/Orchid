/**
 * Zero-dependency TypeScript SDK for the Adyen Payment API v49.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** An amount in minor units together with its ISO 4217 currency code. */
export interface Amount {
  /** Three-character ISO currency code. */
  currency: string;
  /** Amount in minor units. */
  value: number;
}

/** The address of a shopper or merchant. */
export interface Address {
  city: string;
  country: string;
  houseNumberOrName: string;
  postalCode: string;
  stateOrProvince?: string;
  street: string;
}

/** Card data submitted to the Payment API. */
export interface Card {
  cvc?: string;
  expiryMonth?: string;
  expiryYear?: string;
  holderName?: string;
  issueNumber?: string;
  number?: string;
  startMonth?: string;
  startYear?: string;
}

/** Browser information required for 3D Secure. */
export interface BrowserInfo {
  acceptHeader: string;
  colorDepth: number;
  javaEnabled: boolean;
  javaScriptEnabled?: boolean;
  language: string;
  screenHeight: number;
  screenWidth: number;
  timeZoneOffset: number;
  userAgent: string;
}

/** A shopper's name. */
export interface Name {
  firstName: string;
  lastName: string;
}

/** Recurring payment settings. */
export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

/** One item of a split payment. */
export interface SplitAmount {
  currency?: string;
  value: number;
}

/** A split of a payment amount between accounts. */
export interface Split {
  account?: string;
  amount?: SplitAmount;
  description?: string;
  reference?: string;
  type: "BalanceAccount" | "Commission" | "Default" | "MarketPlace" | "PaymentFee" | "Remainder" | "Surcharge" | "Tip" | "VAT";
}

/** Authentication data produced by an MPI. */
export interface ThreeDSecureData {
  authenticationResponse?: "Y" | "N" | "U" | "A";
  cavv?: string;
  cavvAlgorithm?: string;
  directoryResponse?: "A" | "C" | "D" | "I" | "N" | "R" | "U" | "Y";
  dsTransID?: string;
  eci?: string;
  threeDSVersion?: string;
  xid?: string;
}

/** The result of a 3D Secure 2 authentication. */
export interface ThreeDS2Result {
  authenticationValue?: string;
  dsTransID?: string;
  eci?: string;
  messageVersion?: string;
  threeDSServerTransID?: string;
  timestamp?: string;
  transStatus?: string;
  transStatusReason?: string;
  whiteListStatus?: string;
}

/** Display options for the 3D Secure 2 SDK. */
export interface DeviceRenderOptions {
  sdkInterface?: "native" | "html" | "both";
  sdkUiType?: ("multiSelect" | "otherHtml" | "outOfBand" | "singleSelect" | "text")[];
}

/** Ephemeral public key received from the 3D Secure 2 SDK. */
export interface SDKEphemPubKey {
  crv?: string;
  kty?: string;
  x?: string;
  y?: string;
}

/** Request fields for 3D Secure 2. */
export interface ThreeDS2RequestData {
  acquirerBIN?: string;
  acquirerMerchantID?: string;
  authenticationOnly?: boolean;
  challengeIndicator?: "noPreference" | "requestNoChallenge" | "requestChallenge" | "requestChallengeAsMandate";
  deviceChannel: string;
  deviceRenderOptions?: DeviceRenderOptions;
  mcc?: string;
  merchantName?: string;
  messageVersion?: string;
  notificationURL?: string;
  sdkAppID?: string;
  sdkEncData?: string;
  sdkEphemPubKey?: SDKEphemPubKey;
  sdkMaxTimeout?: number;
  sdkReferenceNumber?: string;
  sdkTransID?: string;
  sdkVersion?: string;
  threeDSCompInd?: string;
  threeDSRequestorID?: string;
  threeDSRequestorName?: string;
  threeDSRequestorURL?: string;
  whiteListStatus?: string;
}

/** Shopper account information used by 3D Secure 2. */
export interface AccountInfo {
  accountAgeIndicator?: "notApplicable" | "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  accountChangeDate?: string;
  accountChangeIndicator?: "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  accountCreationDate?: string;
  addCardAttemptsDay?: number;
  deliveryAddressUsageDate?: string;
  deliveryAddressUsageIndicator?: "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  homePhone?: string;
  mobilePhone?: string;
  passwordChangeDate?: string;
  passwordChangeIndicator?: "notApplicable" | "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  pastTransactionsDay?: number;
  pastTransactionsYear?: number;
  paymentAccountAge?: string;
  paymentAccountIndicator?: "notApplicable" | "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  purchasesLast6Months?: number;
  suspiciousActivity?: boolean;
  workPhone?: string;
}

/** A generic named field with a version. */
export interface CommonField {
  name?: string;
  version?: string;
}

/** External platform details. */
export interface ExternalPlatform {
  integrator?: string;
  name?: string;
  version?: string;
}

/** Merchant device details. */
export interface MerchantDevice {
  os?: string;
  osVersion?: string;
  reference?: string;
}

/** Shopper interaction device details. */
export interface ShopperInteractionDevice {
  locale?: string;
  os?: string;
  osVersion?: string;
}

/** Information about the application integrating with Adyen. */
export interface ApplicationInfo {
  adyenLibrary?: CommonField;
  adyenPaymentSource?: CommonField;
  externalPlatform?: ExternalPlatform;
  merchantApplication?: CommonField;
  merchantDevice?: MerchantDevice;
  shopperInteractionDevice?: ShopperInteractionDevice;
}

/** Additional risk fields for 3D Secure 2. */
export interface MerchantRiskIndicator {
  addressMatch?: boolean;
  deliveryAddressIndicator?:
    | "shipToBillingAddress"
    | "shipToVerifiedAddress"
    | "shipToNewAddress"
    | "shipToStore"
    | "digitalGoods"
    | "goodsNotShipped"
    | "other";
  deliveryEmail?: string;
  deliveryTimeframe?: "electronicDelivery" | "sameDayShipping" | "overnightShipping" | "twoOrMoreDaysShipping";
  giftCardAmount?: Amount;
  giftCardCount?: number;
  preOrderDate?: string;
  preOrderPurchase?: boolean;
  reorderItems?: boolean;
}

/** Installment settings for a payment. */
export interface Installments {
  value: number;
}

/** Mandate details for a recurring transaction. */
export interface Mandate {
  amount: string;
  amountRule?: "max" | "exact";
  billingAttemptsRule?: "on" | "before" | "after";
  billingDay?: string;
  endsAt: string;
  frequency: "adhoc" | "daily" | "weekly" | "biWeekly" | "monthly" | "quarterly" | "halfYearly" | "yearly";
  remarks?: string;
  startsAt?: string;
}

/** A foreign exchange quote. */
export interface ForexQuote {
  account?: string;
  accountType?: string;
  baseAmount?: Amount;
  basePoints: number;
  buy?: Amount;
  interbank?: Amount;
  reference?: string;
  sell?: Amount;
  signature?: string;
  source?: string;
  type?: string;
  validTill: string;
}

/** Bank account details. */
export interface BankAccount {
  bankAccountNumber?: string;
  bankCity?: string;
  bankLocationId?: string;
  bankName?: string;
  bic?: string;
  countryCode?: string;
  iban?: string;
  ownerName?: string;
  taxId?: string;
}

/** Primary account holder information. */
export interface PaymentRequest {
  accountInfo?: AccountInfo;
  additionalAmount?: Amount;
  additionalData?: Record<string, string>;
  amount: Amount;
  applicationInfo?: ApplicationInfo;
  bankAccount?: BankAccount;
  billingAddress?: Address;
  browserInfo?: BrowserInfo;
  captureDelayHours?: number;
  card?: Card;
  dateOfBirth?: string;
  dccQuote?: ForexQuote;
  deliveryAddress?: Address;
  deliveryDate?: string;
  deviceFingerprint?: string;
  entityType?: "NaturalPerson" | "CompanyName";
  fraudOffset?: number;
  installments?: Installments;
  mandate?: Mandate;
  mcc?: string;
  merchantAccount: string;
  merchantOrderReference?: string;
  merchantRiskIndicator?: MerchantRiskIndicator;
  metadata?: Record<string, string>;
  mpiData?: ThreeDSecureData;
  nationality?: string;
  orderReference?: string;
  recurring?: Recurring;
  recurringProcessingModel?: "CardOnFile" | "Subscription" | "UnscheduledCardOnFile";
  reference: string;
  selectedBrand?: string;
  selectedRecurringDetailReference?: string;
  sessionId?: string;
  shopperEmail?: string;
  shopperIP?: string;
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperLocale?: string;
  shopperName?: Name;
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
  splits?: Split[];
  store?: string;
  telephoneNumber?: string;
  threeDS2RequestData?: ThreeDS2RequestData;
  totalsGroup?: string;
  trustedShopper?: boolean;
}

/** Payment request completed with a 3D Secure 1 issuer response. */
export interface PaymentRequest3d extends Omit<PaymentRequest, "card" | "threeDS2RequestData"> {
  md: string;
  paResponse: string;
  threeDS2RequestData?: ThreeDS2RequestData;
}

/** Payment request completed with a 3D Secure 2 authentication result. */
export interface PaymentRequest3ds2 extends Omit<PaymentRequest, "threeDS2RequestData"> {
  threeDS2RequestData?: ThreeDS2RequestData;
  threeDS2Result?: ThreeDS2Result;
  threeDS2Token?: string;
}

/** The result of a payment or authorisation request. */
export interface PaymentResult {
  additionalData?: Record<string, string>;
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  fraudResult?: {
    accountScore: number;
    results?: { FraudCheckResult?: { accountScore: number; checkId: number; name: string } }[];
  };
  issuerUrl?: string;
  md?: string;
  paRequest?: string;
  pspReference?: string;
  refusalReason?: string;
  resultCode?:
    | "AuthenticationFinished"
    | "AuthenticationNotRequired"
    | "Authorised"
    | "Cancelled"
    | "ChallengeShopper"
    | "Error"
    | "IdentifyShopper"
    | "PartiallyAuthorised"
    | "Pending"
    | "PresentToShopper"
    | "Received"
    | "RedirectShopper"
    | "Refused"
    | "Success";
}

/** The result of a payment modification request. */
export interface ModificationResult {
  additionalData?: Record<string, string>;
  pspReference: string;
  response:
    | "[capture-received]"
    | "[cancel-received]"
    | "[refund-received]"
    | "[cancelOrRefund-received]"
    | "[adjustAuthorisation-received]"
    | "[donation-received]"
    | "[technical-cancel-received]"
    | "[voidPendingRefund-received]";
}

/** Error payload returned by the Payment API. */
export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** Fields shared by every modification request. */
export interface ModificationRequestBase {
  additionalData?: Record<string, string>;
  merchantAccount: string;
  mpiData?: ThreeDSecureData;
  originalMerchantReference?: string;
  originalReference?: string;
  reference?: string;
  splits?: Split[];
  tenderReference?: string;
  uniqueTerminalId?: string;
}

/** Request for POST /adjustAuthorisation. */
export interface AdjustAuthorisationRequest extends ModificationRequestBase {
  modificationAmount: Amount;
  originalReference: string;
}

/** Request for POST /cancel. */
export interface CancelRequest extends ModificationRequestBase {
  originalReference: string;
}

/** Request for POST /cancelOrRefund. */
export interface CancelOrRefundRequest extends ModificationRequestBase {
  originalReference: string;
}

/** Request for POST /capture. */
export interface CaptureRequest extends ModificationRequestBase {
  modificationAmount: Amount;
  originalReference: string;
}

/** Request for POST /donate. */
export interface DonationRequest {
  donationAccount: string;
  merchantAccount: string;
  modificationAmount: Amount;
  originalReference?: string;
  reference?: string;
}

/** Request for POST /refund. */
export interface RefundRequest extends ModificationRequestBase {
  modificationAmount: Amount;
  originalReference: string;
}

/** Request for POST /technicalCancel. */
export interface TechnicalCancelRequest extends ModificationRequestBase {
  originalMerchantReference: string;
}

/** Request for POST /voidPendingRefund. */
export interface VoidPendingRefundRequest extends ModificationRequestBase {
  merchantAccount: string;
}

/** Request for POST /retrieve3ds2Result. */
export interface ThreeDS2ResultRequest {
  merchantAccount: string;
  pspReference: string;
}

/** Response for POST /retrieve3ds2Result. */
export interface ThreeDS2ResultResponse {
  threeDS2Result?: ThreeDS2Result;
}

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "POST", path: "/adjustAuthorisation", operationId: "post-adjustAuthorisation" },
  { method: "POST", path: "/authorise", operationId: "post-authorise" },
  { method: "POST", path: "/authorise3d", operationId: "post-authorise3d" },
  { method: "POST", path: "/authorise3ds2", operationId: "post-authorise3ds2" },
  { method: "POST", path: "/cancel", operationId: "post-cancel" },
  { method: "POST", path: "/cancelOrRefund", operationId: "post-cancelOrRefund" },
  { method: "POST", path: "/capture", operationId: "post-capture" },
  { method: "POST", path: "/donate", operationId: "post-donate" },
  { method: "POST", path: "/refund", operationId: "post-refund" },
  { method: "POST", path: "/retrieve3ds2Result", operationId: "post-retrieve3ds2Result" },
  { method: "POST", path: "/technicalCancel", operationId: "post-technicalCancel" },
  { method: "POST", path: "/voidPendingRefund", operationId: "post-voidPendingRefund" },
];

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payment/v49";

/** Configuration for {@link PaymentClient}. */
export interface PaymentClientConfig {
  baseUrl?: string;
  apiKey?: string;
  username?: string;
  password?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Error thrown for non-successful HTTP responses. */
export class PaymentError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PaymentError";
    this.status = status;
    this.body = body;
  }
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PaymentError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

/**
 * Client for the Adyen Payment API.
 * All transport uses Web Standards only, so it runs on any modern runtime.
 */
export class PaymentClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: PaymentClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.username = config.username;
    this.password = config.password;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Increases or decreases the authorised amount after the initial authorisation. */
  async adjustAuthorisation(request: AdjustAuthorisationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/adjustAuthorisation", request);
  }

  /** Creates a payment and attempts to obtain an authorisation hold. */
  async authorise(request: PaymentRequest): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise", request);
  }

  /** Completes a 3D Secure 1 payment authorisation. */
  async authorise3d(request: PaymentRequest3d): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise3d", request);
  }

  /** Completes a 3D Secure 2 payment authorisation. */
  async authorise3ds2(request: PaymentRequest3ds2): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise3ds2", request);
  }

  /** Cancels the authorisation hold on a payment. */
  async cancel(request: CancelRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/cancel", request);
  }

  /** Cancels a payment if not captured, otherwise refunds it. */
  async cancelOrRefund(request: CancelOrRefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/cancelOrRefund", request);
  }

  /** Captures the authorisation hold on a payment. */
  async capture(request: CaptureRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/capture", request);
  }

  /** Schedules a donation payment using the details of the original payment. */
  async donate(request: DonationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/donate", request);
  }

  /** Refunds a payment that has previously been captured. */
  async refund(request: RefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/refund", request);
  }

  /** Retrieves the threeDS2Result after a 3D Secure 2 authentication only. */
  async retrieve3ds2Result(request: ThreeDS2ResultRequest): Promise<ThreeDS2ResultResponse> {
    return this.request<ThreeDS2ResultResponse>("POST", "/retrieve3ds2Result", request);
  }

  /** Cancels a payment using the original merchant reference. */
  async technicalCancel(request: TechnicalCancelRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/technicalCancel", request);
  }

  /** Cancels an unreferenced refund request before it has been completed. */
  async voidPendingRefund(request: VoidPendingRefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/voidPendingRefund", request);
  }

  private buildUrl(path: string): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new PaymentError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new PaymentError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    return url;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeader(name, value));
    }
    if (this.apiKey) {
      headers.set("X-API-Key", sanitizeHeader("X-API-Key", this.apiKey));
    } else if (this.username !== undefined && this.password !== undefined) {
      const basic = btoa(`${this.username}:${this.password}`);
      headers.set("Authorization", sanitizeHeader("Authorization", `Basic ${basic}`));
    }
    return headers;
  }

  private async request<T>(method: string, path: string, body: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    let lastError: unknown = new PaymentError("Request failed", 0, undefined);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders();
      headers.set("Content-Type", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new PaymentError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const backoff = this.baseDelayMs * (attempt + 1);
          await delay(parseRetryAfter(response.headers.get("Retry-After"), backoff));
          continue;
        }
        throw new PaymentError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        clearTimeout(timer);
        if (error instanceof PaymentError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }
}
