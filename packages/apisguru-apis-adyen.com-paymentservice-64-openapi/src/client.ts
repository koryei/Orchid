/**
 * Zero-dependency TypeScript SDK for the Adyen Payment API (v64).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Amount in minor units with an ISO 4217 currency code. */
export interface Amount {
  currency: string;
  value: number;
}

/** An address used for billing or delivery. */
export interface Address {
  city: string;
  country: string;
  houseNumberOrName: string;
  postalCode: string;
  stateOrProvince?: string;
  street: string;
}

/** Card data container. */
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

/** Recurring payment settings. */
export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

/** A split item describing how an amount is divided between accounts. */
export interface Split {
  account?: string;
  amount?: { currency?: string; value: number };
  description?: string;
  reference?: string;
  type:
    | "BalanceAccount"
    | "Commission"
    | "Default"
    | "MarketPlace"
    | "PaymentFee"
    | "Remainder"
    | "Surcharge"
    | "Tip"
    | "VAT";
}

/** A 3D Secure authentication payload produced by an MPI. */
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

/** Installment settings for card payments. */
export interface Installments {
  plan?: "regular" | "revolving";
  value: number;
}

/** Mandate details for recurring (UPI) transactions. */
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

/** Shopper account information used for 3D Secure 2. */
export interface AccountInfo {
  accountAgeIndicator?: "notApplicable" | "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  accountChangeDate?: string;
  accountChangeIndicator?: "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  accountCreationDate?: string;
  accountType?: "notApplicable" | "credit" | "debit";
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

/** Result of a 3D Secure 2 authentication. */
export interface ThreeDS2Result {
  authenticationValue?: string;
  cavvAlgorithm?: string;
  dsTransID?: string;
  eci?: string;
  messageVersion?: string;
  threeDSServerTransID?: string;
  timestamp?: string;
  transStatus?: string;
  transStatusReason?: string;
  whiteListStatus?: string;
}

/** Request fields for 3D Secure 2. */
export interface ThreeDS2RequestData {
  acquirerBIN?: string;
  acquirerMerchantID?: string;
  authenticationOnly?: boolean;
  challengeIndicator?: "noPreference" | "requestNoChallenge" | "requestChallenge" | "requestChallengeAsMandate";
  deviceChannel: string;
  deviceRenderOptions?: { sdkInterface?: "native" | "html" | "both"; sdkUiType?: string[] };
  mcc?: string;
  merchantName?: string;
  messageVersion?: string;
  notificationURL?: string;
  sdkAppID?: string;
  sdkEncData?: string;
  sdkEphemPubKey?: { crv?: string; kty?: string; x?: string; y?: string };
  sdkMaxTimeout?: number;
  sdkReferenceNumber?: string;
  sdkTransID?: string;
  sdkVersion?: string;
  threeDSCompInd?: string;
  threeDSRequestorID?: string;
  threeDSRequestorName?: string;
  threeDSRequestorURL?: string;
  transactionType?:
    | "goodsOrServicePurchase"
    | "checkAcceptance"
    | "accountFunding"
    | "quasiCashTransaction"
    | "prepaidActivationAndLoad";
  whiteListStatus?: string;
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

/** Shared shape for payment modification requests. */
export interface ModificationRequest {
  additionalData?: Record<string, string>;
  merchantAccount: string;
  modificationAmount?: Amount;
  mpiData?: ThreeDSecureData;
  originalMerchantReference?: string;
  originalReference?: string;
  reference?: string;
  splits?: Split[];
  tenderReference?: string;
  uniqueTerminalId?: string;
}

/** Body of `/authorise`. */
export interface PaymentRequest {
  accountInfo?: AccountInfo;
  additionalAmount?: Amount;
  additionalData?: Record<string, string>;
  amount: Amount;
  applicationInfo?: Record<string, unknown>;
  bankAccount?: Record<string, string>;
  billingAddress?: Address;
  browserInfo?: BrowserInfo;
  captureDelayHours?: number;
  card?: Card;
  dateOfBirth?: string;
  dccQuote?: Record<string, unknown>;
  deliveryAddress?: Address;
  deliveryDate?: string;
  deviceFingerprint?: string;
  enableRealTimeUpdate?: boolean;
  entityType?: "NaturalPerson" | "CompanyName";
  fraudOffset?: number;
  fundDestination?: Record<string, unknown>;
  fundSource?: Record<string, unknown>;
  fundingSource?: "credit" | "debit";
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
  shopperName?: { firstName: string; lastName: string };
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
  splits?: Split[];
  store?: string;
  telephoneNumber?: string;
  threeDS2RequestData?: ThreeDS2RequestData;
  threeDSAuthenticationOnly?: boolean;
  totalsGroup?: string;
  trustedShopper?: boolean;
}

/** Body of `/authorise3d`. */
export interface PaymentRequest3d extends PaymentRequest {
  md: string;
  paResponse: string;
}

/** Body of `/authorise3ds2`. */
export interface PaymentRequest3ds2 extends PaymentRequest {
  threeDS2Result?: ThreeDS2Result;
  threeDS2Token?: string;
}

/** Body of `/cancelOrRefund`. */
export interface CancelOrRefundRequest extends ModificationRequest {
  originalReference: string;
}

/** Body of `/donate`. */
export interface DonationRequest {
  donationAccount: string;
  merchantAccount: string;
  modificationAmount: Amount;
  originalReference?: string;
  reference?: string;
}

/** Body of `/getAuthenticationResult`. */
export interface AuthenticationResultRequest {
  merchantAccount: string;
  pspReference: string;
}

/** Body of `/retrieve3ds2Result`. */
export interface ThreeDS2ResultRequest {
  merchantAccount: string;
  pspReference: string;
}

/** Response of `/retrieve3ds2Result`. */
export interface ThreeDS2ResultResponse {
  threeDS2Result?: ThreeDS2Result;
}

/** Response of `/getAuthenticationResult`. */
export interface AuthenticationResultResponse {
  threeDS1Result?: {
    cavv?: string;
    cavvAlgorithm?: string;
    eci?: string;
    threeDAuthenticatedResponse?: string;
    threeDOfferedResponse?: string;
    xid?: string;
  };
  threeDS2Result?: ThreeDS2Result;
}

/** Response of a payment operation. */
export interface PaymentResult {
  additionalData?: Record<string, string>;
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  fraudResult?: { accountScore: number; results?: Array<Record<string, unknown>> };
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

/** Response of a payment modification operation. */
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

/** Adyen service error payload. */
export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payment/v64";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/adjustAuthorisation", operationId: "post-adjustAuthorisation" },
  { method: "POST", path: "/authorise", operationId: "post-authorise" },
  { method: "POST", path: "/authorise3d", operationId: "post-authorise3d" },
  { method: "POST", path: "/authorise3ds2", operationId: "post-authorise3ds2" },
  { method: "POST", path: "/cancel", operationId: "post-cancel" },
  { method: "POST", path: "/cancelOrRefund", operationId: "post-cancelOrRefund" },
  { method: "POST", path: "/capture", operationId: "post-capture" },
  { method: "POST", path: "/donate", operationId: "post-donate" },
  { method: "POST", path: "/getAuthenticationResult", operationId: "post-getAuthenticationResult" },
  { method: "POST", path: "/refund", operationId: "post-refund" },
  { method: "POST", path: "/retrieve3ds2Result", operationId: "post-retrieve3ds2Result" },
  { method: "POST", path: "/technicalCancel", operationId: "post-technicalCancel" },
  { method: "POST", path: "/voidPendingRefund", operationId: "post-voidPendingRefund" },
] as const;

export interface SDKConfig {
  /** Base URL of the service, defaults to the Adyen test endpoint. */
  baseUrl?: string;
  /** Static API key sent as `X-API-Key`. */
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

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PaymentError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new PaymentError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new PaymentError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new PaymentError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

export class PaymentClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      if (this.cfg.apiKey) {
        headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
      } else if (this.cfg.basicAuth) {
        headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new PaymentError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof PaymentError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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
    throw lastError;
  }

  private modify(path: string, body: ModificationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", path, body);
  }

  /** Increase or decrease the authorised amount after authorisation. */
  adjustAuthorisation(body: ModificationRequest): Promise<ModificationResult> {
    return this.modify("/adjustAuthorisation", body);
  }

  /** Create a payment and obtain an authorisation hold. */
  authorise(body: PaymentRequest): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise", body);
  }

  /** Complete a 3D Secure 1 authorisation. */
  authorise3d(body: PaymentRequest3d): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise3d", body);
  }

  /** Complete a 3D Secure 2 authorisation. */
  authorise3ds2(body: PaymentRequest3ds2): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise3ds2", body);
  }

  /** Cancel the authorisation hold on a payment. */
  cancel(body: ModificationRequest): Promise<ModificationResult> {
    return this.modify("/cancel", body);
  }

  /** Cancel a payment if not captured, otherwise refund it. */
  cancelOrRefund(body: CancelOrRefundRequest): Promise<ModificationResult> {
    return this.modify("/cancelOrRefund", body);
  }

  /** Capture the authorisation hold on a payment. */
  capture(body: ModificationRequest): Promise<ModificationResult> {
    return this.modify("/capture", body);
  }

  /** Schedule a donation using the details of the original payment. */
  donate(body: DonationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/donate", body);
  }

  /** Return the authentication result after a 3D Secure authentication only. */
  getAuthenticationResult(body: AuthenticationResultRequest): Promise<AuthenticationResultResponse> {
    return this.request<AuthenticationResultResponse>("POST", "/getAuthenticationResult", body);
  }

  /** Refund a previously captured payment. */
  refund(body: ModificationRequest): Promise<ModificationResult> {
    return this.modify("/refund", body);
  }

  /** Retrieve the threeDS2Result after a 3D Secure 2 authentication only. */
  retrieve3ds2Result(body: ThreeDS2ResultRequest): Promise<ThreeDS2ResultResponse> {
    return this.request<ThreeDS2ResultResponse>("POST", "/retrieve3ds2Result", body);
  }

  /** Cancel a payment using your own merchant reference. */
  technicalCancel(body: ModificationRequest): Promise<ModificationResult> {
    return this.modify("/technicalCancel", body);
  }

  /** Cancel an unreferenced refund before it completes. */
  voidPendingRefund(body: ModificationRequest): Promise<ModificationResult> {
    return this.modify("/voidPendingRefund", body);
  }
}

export function createClient(config: SDKConfig = {}): PaymentClient {
  return new PaymentClient(config);
}
