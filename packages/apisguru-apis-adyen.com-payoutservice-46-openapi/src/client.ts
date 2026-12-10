/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (v46).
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

/** Configuration for {@link PayoutServiceClient}. */
export interface PayoutServiceClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PayoutApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PayoutApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v46";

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
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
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

// ---------------------------------------------------------------------------
// Shared model types
// ---------------------------------------------------------------------------

export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

export interface SplitAmount extends JsonObject {
  value: number;
  currency?: string;
}

export type SplitType =
  | "BalanceAccount"
  | "Commission"
  | "Default"
  | "MarketPlace"
  | "PaymentFee"
  | "VAT"
  | "Verification";

export interface Split extends JsonObject {
  amount: SplitAmount;
  type: SplitType;
  account?: string;
  description?: string;
  reference?: string;
}

export interface Address extends JsonObject {
  street: string;
  houseNumberOrName: string;
  city: string;
  postalCode: string;
  country: string;
  stateOrProvince?: string;
}

export interface Name extends JsonObject {
  firstName: string;
  lastName: string;
  gender: "MALE" | "FEMALE" | "UNKNOWN";
  infix?: string;
}

export interface Card extends JsonObject {
  number: string;
  expiryMonth: string;
  expiryYear: string;
  holderName: string;
  cvc?: string;
  issueNumber?: string;
  startMonth?: string;
  startYear?: string;
}

export interface BankAccount extends JsonObject {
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

export interface Recurring extends JsonObject {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE";
}

export interface FraudCheckResult extends JsonObject {
  accountScore: number;
  checkId: number;
  name: string;
}

export interface FraudResult extends JsonObject {
  accountScore: number;
  results?: FraudCheckResult[];
}

export interface ForexQuote extends JsonObject {
  basePoints: number;
  validTill: string;
  account?: string;
  accountType?: string;
  baseAmount?: Amount;
  buy?: Amount;
  interbank?: Amount;
  reference?: string;
  sell?: Amount;
  signature?: string;
  source?: string;
  type?: string;
}

export interface Installments extends JsonObject {
  value: number;
}

export interface MerchantRiskIndicator extends JsonObject {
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
  deliveryTimeframe?:
    | "electronicDelivery"
    | "sameDayShipping"
    | "overnightShipping"
    | "twoOrMoreDaysShipping";
  giftCardAmount?: Amount;
  giftCardCount?: number;
  preOrderDate?: string;
  preOrderPurchase?: boolean;
  reorderItems?: boolean;
}

export interface BrowserInfo extends JsonObject {
  acceptHeader: string;
  colorDepth: number;
  javaEnabled: boolean;
  language: string;
  screenHeight: number;
  screenWidth: number;
  timeZoneOffset: number;
  userAgent: string;
  javaScriptEnabled?: boolean;
}

export interface CommonField extends JsonObject {
  name?: string;
  version?: string;
}

export interface ExternalPlatform extends JsonObject {
  integrator?: string;
  name?: string;
  version?: string;
}

export interface MerchantDevice extends JsonObject {
  os?: string;
  osVersion?: string;
  reference?: string;
}

export interface ShopperInteractionDevice extends JsonObject {
  locale?: string;
  os?: string;
  osVersion?: string;
}

export interface ApplicationInfo extends JsonObject {
  adyenLibrary?: CommonField;
  adyenPaymentSource?: CommonField;
  externalPlatform?: ExternalPlatform;
  merchantApplication?: CommonField;
  merchantDevice?: MerchantDevice;
  shopperInteractionDevice?: ShopperInteractionDevice;
}

export interface DeviceRenderOptions extends JsonObject {
  sdkInterface?: "native" | "html" | "both";
  sdkUiType?: Array<"multiSelect" | "otherHtml" | "outOfBand" | "singleSelect" | "text">;
}

export interface SDKEphemPubKey extends JsonObject {
  crv?: string;
  kty?: string;
  x?: string;
  y?: string;
}

export interface ThreeDS2RequestData extends JsonObject {
  deviceChannel: string;
  authenticationOnly?: boolean;
  challengeIndicator?:
    | "noPreference"
    | "requestNoChallenge"
    | "requestChallenge"
    | "requestChallengeAsMandate";
  deviceRenderOptions?: DeviceRenderOptions;
  messageVersion?: string;
  notificationURL?: string;
  sdkAppID?: string;
  sdkEncData?: string;
  sdkEphemPubKey?: SDKEphemPubKey;
  sdkMaxTimeout?: number;
  sdkReferenceNumber?: string;
  sdkTransID?: string;
  threeDSCompInd?: string;
  threeDSRequestorID?: string;
  threeDSRequestorName?: string;
  threeDSRequestorURL?: string;
}

export interface ThreeDSecureData extends JsonObject {
  authenticationResponse?: "Y" | "N" | "U" | "A";
  cavv?: string;
  cavvAlgorithm?: string;
  directoryResponse?: "A" | "C" | "D" | "I" | "N" | "R" | "U" | "Y";
  dsTransID?: string;
  eci?: string;
  threeDSVersion?: string;
  xid?: string;
}

export interface AccountInfo extends JsonObject {
  accountAgeIndicator?:
    | "notApplicable"
    | "thisTransaction"
    | "lessThan30Days"
    | "from30To60Days"
    | "moreThan60Days";
  accountChangeDate?: string;
  accountChangeIndicator?: "thisTransaction" | "lessThan30Days" | "from30To60Days" | "moreThan60Days";
  accountCreationDate?: string;
  addCardAttemptsDay?: number;
  deliveryAddressUsageDate?: string;
  deliveryAddressUsageIndicator?:
    | "thisTransaction"
    | "lessThan30Days"
    | "from30To60Days"
    | "moreThan60Days";
  homePhone?: string;
  mobilePhone?: string;
  passwordChangeDate?: string;
  passwordChangeIndicator?:
    | "notApplicable"
    | "thisTransaction"
    | "lessThan30Days"
    | "from30To60Days"
    | "moreThan60Days";
  pastTransactionsDay?: number;
  pastTransactionsYear?: number;
  paymentAccountAge?: string;
  paymentAccountIndicator?:
    | "notApplicable"
    | "thisTransaction"
    | "lessThan30Days"
    | "from30To60Days"
    | "moreThan60Days";
  purchasesLast6Months?: number;
  suspiciousActivity?: boolean;
  workPhone?: string;
}

export interface FundSource extends JsonObject {
  additionalData?: Record<string, string>;
  billingAddress?: Address;
  card?: Card;
  shopperEmail?: string;
  shopperName?: Name;
  telephoneNumber?: string;
}

export type PayoutResultCode =
  | "AuthenticationFinished"
  | "Authorised"
  | "Cancelled"
  | "ChallengeShopper"
  | "Error"
  | "IdentifyShopper"
  | "Pending"
  | "PresentToShopper"
  | "Received"
  | "RedirectShopper"
  | "Refused";

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface ModifyRequest extends JsonObject {
  merchantAccount: string;
  originalReference: string;
  additionalData?: Record<string, string>;
}

export interface PayoutRequest extends JsonObject {
  merchantAccount: string;
  reference: string;
  amount: Amount;
  accountInfo?: AccountInfo;
  additionalAmount?: Amount;
  additionalData?: JsonObject;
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
  fundSource?: FundSource;
  installments?: Installments;
  mcc?: string;
  merchantOrderReference?: string;
  merchantRiskIndicator?: MerchantRiskIndicator;
  metadata?: Record<string, string>;
  mpiData?: ThreeDSecureData;
  nationality?: string;
  orderReference?: string;
  recurring?: Recurring;
  recurringProcessingModel?: "CardOnFile" | "Subscription" | "UnscheduledCardOnFile";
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

export type PayoutEntityType = "NaturalPerson" | "Company";

export interface StoreDetailRequest extends JsonObject {
  merchantAccount: string;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  dateOfBirth: string;
  nationality: string;
  entityType: PayoutEntityType;
  additionalData?: Record<string, string>;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  fraudOffset?: number;
  selectedBrand?: string;
  shopperName?: Name;
  socialSecurityNumber?: string;
}

export interface StoreDetailAndSubmitRequest extends StoreDetailRequest {
  reference: string;
  amount: Amount;
  shopperStatement?: string;
}

export interface SubmitRequest extends JsonObject {
  merchantAccount: string;
  reference: string;
  amount: Amount;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  selectedRecurringDetailReference: string;
  additionalData?: Record<string, string>;
  dateOfBirth?: string;
  entityType?: PayoutEntityType;
  fraudOffset?: number;
  nationality?: string;
  shopperName?: Name;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export interface ModifyResponse extends JsonObject {
  pspReference: string;
  response: string;
  additionalData?: Record<string, string>;
}

export interface PayoutResponse extends JsonObject {
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  fraudResult?: FraudResult;
  issuerUrl?: string;
  md?: string;
  paRequest?: string;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: PayoutResultCode;
  additionalData?: JsonObject;
}

export interface StoreDetailResponse extends JsonObject {
  pspReference: string;
  recurringDetailReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
}

export interface StoreDetailAndSubmitResponse extends JsonObject {
  pspReference: string;
  resultCode: string;
  refusalReason?: string;
  additionalData?: Record<string, string>;
}

export interface SubmitResponse extends JsonObject {
  pspReference: string;
  resultCode: string;
  refusalReason?: string;
  additionalData?: Record<string, string>;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/confirmThirdParty", operationId: "post-confirmThirdParty" },
  { method: "POST", path: "/declineThirdParty", operationId: "post-declineThirdParty" },
  { method: "POST", path: "/payout", operationId: "post-payout" },
  { method: "POST", path: "/storeDetail", operationId: "post-storeDetail" },
  {
    method: "POST",
    path: "/storeDetailAndSubmitThirdParty",
    operationId: "post-storeDetailAndSubmitThirdParty",
  },
  { method: "POST", path: "/submitThirdParty", operationId: "post-submitThirdParty" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Adyen Payout API v46.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class PayoutServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PayoutServiceClientConfig = {}) {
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

    for (let attempt = 0; ; attempt += 1) {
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
        throw new PayoutApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof PayoutApiError) {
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
  }

  confirmThirdParty(body: ModifyRequest, options?: RequestOptions): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/confirmThirdParty", body, options);
  }

  declineThirdParty(body: ModifyRequest, options?: RequestOptions): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/declineThirdParty", body, options);
  }

  payout(body: PayoutRequest, options?: RequestOptions): Promise<PayoutResponse> {
    return this.request<PayoutResponse>("POST", "/payout", body, options);
  }

  storeDetail(body: StoreDetailRequest, options?: RequestOptions): Promise<StoreDetailResponse> {
    return this.request<StoreDetailResponse>("POST", "/storeDetail", body, options);
  }

  storeDetailAndSubmitThirdParty(
    body: StoreDetailAndSubmitRequest,
    options?: RequestOptions
  ): Promise<StoreDetailAndSubmitResponse> {
    return this.request<StoreDetailAndSubmitResponse>(
      "POST",
      "/storeDetailAndSubmitThirdParty",
      body,
      options
    );
  }

  submitThirdParty(body: SubmitRequest, options?: RequestOptions): Promise<SubmitResponse> {
    return this.request<SubmitResponse>("POST", "/submitThirdParty", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PayoutServiceClientConfig = {}): PayoutServiceClient {
  return new PayoutServiceClient(config);
}
