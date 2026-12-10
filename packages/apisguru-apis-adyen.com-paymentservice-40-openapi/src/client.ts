/**
 * Zero-dependency TypeScript SDK for the Adyen Payment API (v40).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payment/v40";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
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
] as const;

/** Key/value bag of additional data accepted by the payment endpoints. */
export type AdditionalData = Record<string, string>;

export interface Amount {
  /** The three-character ISO currency code. */
  currency: string;
  /** The amount in minor units. */
  value: number;
}

export interface Address {
  city: string;
  country: string;
  houseNumberOrName: string;
  postalCode: string;
  stateOrProvince?: string;
  street: string;
}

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

export interface Name {
  firstName: string;
  lastName: string;
}

export interface SplitAmount {
  currency?: string;
  value: number;
}

export type SplitType =
  | "BalanceAccount"
  | "Commission"
  | "Default"
  | "MarketPlace"
  | "PaymentFee"
  | "Remainder"
  | "Surcharge"
  | "Tip"
  | "VAT";

export interface Split {
  account?: string;
  amount?: SplitAmount;
  description?: string;
  reference?: string;
  type: SplitType;
}

export interface Installments {
  value: number;
}

export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

export type RecurringProcessingModel = "CardOnFile" | "Subscription" | "UnscheduledCardOnFile";

export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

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

export interface ThreeDS2Result {
  authenticationValue?: string;
  dsTransID?: string;
  eci?: string;
  threeDSServerTransID?: string;
  timestamp?: string;
  transStatus?: string;
  transStatusReason?: string;
}

export interface ThreeDS2RequestData {
  authenticationOnly?: boolean;
  challengeIndicator?: "noPreference" | "requestNoChallenge" | "requestChallenge" | "requestChallengeAsMandate";
  deviceChannel: string;
  messageVersion?: string;
  notificationURL?: string;
  sdkAppID?: string;
  sdkEncData?: string;
  sdkMaxTimeout?: number;
  sdkReferenceNumber?: string;
  sdkTransID?: string;
  sdkVersion?: string;
  threeDSCompInd?: string;
  threeDSRequestorID?: string;
  threeDSRequestorName?: string;
  threeDSRequestorURL?: string;
}

export interface AccountInfo {
  accountAgeIndicator?: string;
  accountChangeDate?: string;
  accountChangeIndicator?: string;
  accountCreationDate?: string;
  addCardAttemptsDay?: number;
  deliveryAddressUsageDate?: string;
  deliveryAddressUsageIndicator?: string;
  homePhone?: string;
  mobilePhone?: string;
  passwordChangeDate?: string;
  passwordChangeIndicator?: string;
  pastTransactionsDay?: number;
  pastTransactionsYear?: number;
  paymentAccountAge?: string;
  paymentAccountIndicator?: string;
  purchasesLast6Months?: number;
  suspiciousActivity?: boolean;
  workPhone?: string;
}

export interface CommonField {
  name?: string;
  version?: string;
}

export interface ExternalPlatform {
  integrator?: string;
  name?: string;
  version?: string;
}

export interface MerchantDevice {
  os?: string;
  osVersion?: string;
  reference?: string;
}

export interface ShopperInteractionDevice {
  locale?: string;
  os?: string;
  osVersion?: string;
}

export interface ApplicationInfo {
  adyenLibrary?: CommonField;
  adyenPaymentSource?: CommonField;
  externalPlatform?: ExternalPlatform;
  merchantApplication?: CommonField;
  merchantDevice?: MerchantDevice;
  shopperInteractionDevice?: ShopperInteractionDevice;
}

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

export interface FraudCheckResult {
  accountScore: number;
  checkId: number;
  name: string;
}

export interface FraudCheckResultWrapper {
  FraudCheckResult?: FraudCheckResult;
}

export interface FraudResult {
  accountScore: number;
  results?: FraudCheckResultWrapper[];
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export type ModificationResponse =
  | "[capture-received]"
  | "[cancel-received]"
  | "[refund-received]"
  | "[cancelOrRefund-received]"
  | "[adjustAuthorisation-received]"
  | "[donation-received]"
  | "[technical-cancel-received]"
  | "[voidPendingRefund-received]";

export interface ModificationResult {
  additionalData?: AdditionalData;
  pspReference: string;
  response: ModificationResponse;
}

export type PaymentResultCode =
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

export interface PaymentResult {
  additionalData?: AdditionalData;
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  fraudResult?: FraudResult;
  issuerUrl?: string;
  md?: string;
  paRequest?: string;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: PaymentResultCode;
}

export interface ModificationRequest {
  additionalData?: AdditionalData;
  merchantAccount: string;
  modificationAmount?: Amount;
  originalMerchantReference?: string;
  originalReference?: string;
  reference?: string;
  splits?: Split[];
  tenderReference?: string;
  uniqueTerminalId?: string;
}

export interface AdjustAuthorisationRequest extends ModificationRequest {
  modificationAmount: Amount;
  originalReference: string;
}

export interface CancelRequest extends ModificationRequest {
  originalReference: string;
}

export interface CancelOrRefundRequest extends ModificationRequest {
  originalReference: string;
}

export interface CaptureRequest extends ModificationRequest {
  modificationAmount: Amount;
  originalReference: string;
}

export interface DonationRequest extends ModificationRequest {
  donationAccount: string;
  modificationAmount: Amount;
}

export interface RefundRequest extends ModificationRequest {
  modificationAmount: Amount;
  originalReference: string;
}

export interface TechnicalCancelRequest extends ModificationRequest {
  originalMerchantReference: string;
}

export interface VoidPendingRefundRequest extends ModificationRequest {}

export interface PaymentRequestBase {
  accountInfo?: AccountInfo;
  additionalAmount?: Amount;
  additionalData?: AdditionalData;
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
  recurringProcessingModel?: RecurringProcessingModel;
  reference: string;
  selectedBrand?: string;
  selectedRecurringDetailReference?: string;
  sessionId?: string;
  shopperEmail?: string;
  shopperIP?: string;
  shopperInteraction?: ShopperInteraction;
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

export interface PaymentRequest extends PaymentRequestBase {}

export interface PaymentRequest3d extends Omit<PaymentRequestBase, "amount" | "reference"> {
  amount?: Amount;
  md: string;
  paResponse: string;
  reference?: string;
}

export interface PaymentRequest3ds2 extends PaymentRequestBase {
  threeDS2Result?: ThreeDS2Result;
  threeDS2Token?: string;
}

export interface ThreeDS2ResultRequest {
  merchantAccount: string;
  pspReference: string;
}

export interface ThreeDS2ResultResponse {
  threeDS2Result?: ThreeDS2Result;
}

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

  /** Change the authorised amount of a payment. */
  adjustAuthorisation(body: AdjustAuthorisationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/adjustAuthorisation", body);
  }

  /** Create an authorisation for a payment. */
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

  /** Cancel an authorisation. */
  cancel(body: CancelRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/cancel", body);
  }

  /** Cancel a payment or refund it when it was already captured. */
  cancelOrRefund(body: CancelOrRefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/cancelOrRefund", body);
  }

  /** Capture an authorisation. */
  capture(body: CaptureRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/capture", body);
  }

  /** Create a donation payment. */
  donate(body: DonationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/donate", body);
  }

  /** Refund a captured payment. */
  refund(body: RefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/refund", body);
  }

  /** Retrieve the 3D Secure 2 authentication result. */
  retrieve3ds2Result(body: ThreeDS2ResultRequest): Promise<ThreeDS2ResultResponse> {
    return this.request<ThreeDS2ResultResponse>("POST", "/retrieve3ds2Result", body);
  }

  /** Cancel a payment using your own merchant reference. */
  technicalCancel(body: TechnicalCancelRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/technicalCancel", body);
  }

  /** Cancel an unreferenced refund before it completes. */
  voidPendingRefund(body: VoidPendingRefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/voidPendingRefund", body);
  }
}

export function createClient(config: SDKConfig = {}): PaymentClient {
  return new PaymentClient(config);
}
