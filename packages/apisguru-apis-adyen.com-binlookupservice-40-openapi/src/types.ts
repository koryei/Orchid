/** A monetary amount in minor units together with its ISO 4217 currency code. */
export interface Amount {
  /** Three-character ISO currency code, for example EUR. */
  currency: string;
  /** Amount in minor units, for example 1234 for EUR 12.34. */
  value: number;
}

/** Card BIN information returned when a BIN lookup or cost estimate resolves a card. */
export interface CardBin {
  /** First six digits of the card number. */
  bin?: string;
  /** True when the card is a commercial card. */
  commercial?: boolean;
  /** Card funding source, for example CHARGE, CREDIT, DEBIT or PREPAID. */
  fundingSource?: string;
  /** Availability of funds indicator for the card network. */
  fundsAvailability?: string;
  /** Issuing bank of the card. */
  issuingBank?: string;
  /** Country the card was issued in. */
  issuingCountry?: string;
  /** Currency of the card. */
  issuingCurrency?: string;
  /** Payment method associated with the card, for example visa, mc or amex. */
  paymentMethod?: string;
  /** Whether a payout is eligible for this card. */
  payoutEligible?: string;
  /** Last four digits of the card number. */
  summary?: string;
}

/** Assumptions applied when estimating the cost of a transaction. */
export interface CostEstimateAssumptions {
  /** If true, the cardholder is expected to authorise successfully via 3D Secure. */
  assume3DSecureAuthenticated?: boolean;
  /** If true, the transaction is expected to carry valid Level 3 data. */
  assumeLevel3Data?: boolean;
  /** Number of installments, when greater than zero. */
  installments?: number;
}

/** Request body for the cost estimation endpoint. */
export interface CostEstimateRequest {
  /** Transaction amount used as the base for the estimate. */
  amount: Amount;
  /** Assumptions about the expected characteristics of the transaction. */
  assumptions?: CostEstimateAssumptions;
  /** Card number for PCI compliant integrations, without separators. */
  cardNumber?: string;
  /** Encrypted card number for non PCI compliant integrations. */
  encryptedCardNumber?: string;
  /** Merchant account identifier processing the transaction. */
  merchantAccount: string;
  /** Additional merchant data for non Adyen acquirers. */
  merchantDetails?: MerchantDetails;
  /** Recurring settings for tokenized payments. */
  recurring?: Recurring;
  /** Stored recurring detail reference, or LATEST. */
  selectedRecurringDetailReference?: string;
  /** Sales channel the shopper is using. */
  shopperInteraction?: ShopperInteraction;
  /** Unique shopper reference, required for recurring payments. */
  shopperReference?: string;
}

/** Response body of the cost estimation endpoint. */
export interface CostEstimateResponse {
  /** Card BIN details resolved for the request. */
  cardBin?: CardBin;
  /** Estimated cost, scheme fee plus interchange, in the settlement currency. */
  costEstimateAmount?: Amount;
  /** Result of the cost estimation. */
  resultCode?: string;
  /** How the charges can be passed on to the cardholder: ZERO, PASSTHROUGH or UNLIMITED. */
  surchargeType?: string;
}

/** Directory Server public key used by the 3D Secure 2 device fingerprinting flow. */
export interface DSPublicKeyDetail {
  /** Card brand. */
  brand?: string;
  /** Directory Server identifier. */
  directoryServerId?: string;
  /** Version of the mobile 3D Secure 2 SDK that produced the key. */
  fromSDKVersion?: string;
  /** Base64 encoded public key used to encrypt device information. */
  publicKey?: string;
  /** Directory Server root certificates. */
  rootCertificates?: string;
}

/** Merchant data for merchants that do not use Adyen as authorisation gateway. */
export interface MerchantDetails {
  /** Two-letter ISO 3166 country code of the card acceptor location. */
  countryCode?: string;
  /** True when the merchant is enrolled in 3D Secure for the card network. */
  enrolledIn3DSecure?: boolean;
  /** Four digit merchant category code. */
  mcc?: string;
}

/** Recurring contract used for the payment. */
export type RecurringContract = "ONECLICK" | "RECURRING" | "PAYOUT";

/** Token service that stores the recurring detail. */
export type TokenService = "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";

/** Sales channel through which the shopper gives their card details. */
export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

/** Recurring settings for tokenized payments. */
export interface Recurring {
  /** Type of recurring contract. */
  contract?: RecurringContract;
  /** Descriptive name for this recurring detail. */
  recurringDetailName?: string;
  /** Date after which no further authorisations are performed. */
  recurringExpiry?: string;
  /** Minimum number of days between authorisations. */
  recurringFrequency?: string;
  /** Name of the token service. */
  tokenService?: TokenService;
}

/** Error payload returned by the BinLookup API for unsuccessful responses. */
export interface ServiceError {
  /** Error code mapped to the error message. */
  errorCode?: string;
  /** Category of the error. */
  errorType?: string;
  /** Short explanation of the issue. */
  message?: string;
  /** PSP reference of the payment. */
  pspReference?: string;
  /** HTTP response status. */
  status?: number;
}

/** Brand and card range pair returned by the 3D Secure 2 availability lookup. */
export interface ThreeDS2CardRangeDetail {
  /** Card brand. */
  brandCode?: string;
  /** BIN end range. */
  endRange?: string;
  /** BIN start range. */
  startRange?: string;
  /** 3D Secure protocol version. */
  threeDS2Version?: string;
  /** URL to send the device fingerprint to in a browser based 3D Secure 2 flow. */
  threeDSMethodURL?: string;
}

/** Request body for the 3D Secure availability endpoint. */
export interface ThreeDSAvailabilityRequest {
  /** Extra data entries required for this particular request. */
  additionalData?: Record<string, string>;
  /** Card brands to check. */
  brands?: string[];
  /** Card number or BIN. */
  cardNumber?: string;
  /** Merchant account identifier. */
  merchantAccount: string;
  /** Recurring detail reference corresponding to a card. */
  recurringDetailReference?: string;
  /** Unique shopper reference. */
  shopperReference?: string;
}

/** Response body of the 3D Secure availability endpoint. */
export interface ThreeDSAvailabilityResponse {
  /** Directory Server public keys for 3D Secure 2. */
  dsPublicKeys?: DSPublicKeyDetail[];
  /** True when 3D Secure 1 is supported. */
  threeDS1Supported?: boolean;
  /** Brand and card range pairs. */
  threeDS2CardRangeDetails?: ThreeDS2CardRangeDetail[];
  /** True when 3D Secure 2 is supported. */
  threeDS2supported?: boolean;
}
