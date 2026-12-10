/**
 * Zero-dependency TypeScript SDK for the AWS Payment Cryptography Data Plane
 * API (2022-02-03).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-payment-cryptography-data-2022-02-03-openapi.json`.
 */
import { fillPath, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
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

/** Configuration for {@link PaymentCryptographyDataClient}. */
export interface PaymentCryptographyDataClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PaymentCryptographyDataApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PaymentCryptographyDataApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://dataplane.payment-cryptography.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** `keyARN` of a key or an alias such as `alias/payment`. */
export type KeyArnOrAlias = string;
/** Hex encoded string. */
export type HexString = string;
/** Primary Account Number, 12 to 19 digits. */
export type PrimaryAccountNumber = string;

/** Parameters that are required to perform encryption and decryption operations. */
export interface EncryptionDecryptionAttributes {
  Asymmetric?: { PaddingType?: PaddingType };
  Dukpt?: DukptEncryptionAttributes;
  Symmetric?: SymmetricEncryptionAttributes;
}

/** Parameters that are required to encrypt plaintext data using DUKPT. */
export interface DukptEncryptionAttributes {
  DukptKeyDerivationType?: DukptDerivationType;
  DukptKeyVariant?: DukptKeyVariant;
  InitializationVector?: HexString;
  KeySerialNumber: HexString;
  Mode?: "ECB" | "CBC";
}

/** Parameters required to encrypt plaintext data using symmetric keys. */
export interface SymmetricEncryptionAttributes {
  InitializationVector?: HexString;
  Mode: EncryptionMode;
  PaddingType?: PaddingType;
}

/** Asymmetric padding scheme. */
export type PaddingType = "PKCS1" | "OAEP_SHA1" | "OAEP_SHA256" | "OAEP_SHA512";
/** Symmetric block cipher mode of operation. */
export type EncryptionMode = "ECB" | "CBC" | "CFB" | "CFB1" | "CFB8" | "CFB64" | "CFB128" | "OFB";
/** DUKPT derivation type. */
export type DukptDerivationType = "TDES_2KEY" | "TDES_3KEY" | "AES_128" | "AES_192" | "AES_256";
/** DUKPT key variant. */
export type DukptKeyVariant = "BIDIRECTIONAL" | "REQUEST" | "RESPONSE";

/** Parameters that are required for DUKPT, HMAC, or EMV MAC generation or verification. */
export interface MacAttributes {
  Algorithm?: MacAlgorithm;
  DukptCmac?: MacAlgorithmDukpt;
  DukptIso9797Algorithm1?: MacAlgorithmDukpt;
  DukptIso9797Algorithm3?: MacAlgorithmDukpt;
  EmvMac?: MacAlgorithmEmv;
}

/** MAC algorithm selector. */
export type MacAlgorithm =
  | "ISO9797_ALGORITHM1"
  | "ISO9797_ALGORITHM3"
  | "CMAC"
  | "HMAC_SHA224"
  | "HMAC_SHA256"
  | "HMAC_SHA384"
  | "HMAC_SHA512";

/** Parameters required for DUKPT MAC generation and verification. */
export interface MacAlgorithmDukpt {
  DukptDerivationType?: DukptDerivationType;
  DukptKeyVariant: DukptKeyVariant;
  KeySerialNumber: HexString;
}

/** Parameters that are required for EMV MAC generation and verification. */
export interface MacAlgorithmEmv {
  MajorKeyDerivationMode: "EMV_OPTION_A" | "EMV_OPTION_B";
  PanSequenceNumber: HexString;
  PrimaryAccountNumber: PrimaryAccountNumber;
  SessionKeyDerivationMode: SessionKeyDerivationMode;
  SessionKeyDerivationValue: SessionKeyDerivationValue;
}

/** Session key derivation mode for EMV MAC. */
export type SessionKeyDerivationMode =
  | "EMV_COMMON_SESSION_KEY"
  | "EMV2000"
  | "AMEX"
  | "MASTERCARD_SESSION_KEY"
  | "VISA";

/** Parameters to derive session key value using a MAC EMV algorithm. */
export interface SessionKeyDerivationValue {
  ApplicationCryptogram?: HexString;
  ApplicationTransactionCounter?: HexString;
}

/** Parameters that are required for PIN data generation. */
export interface PinGenerationAttributes {
  Ibm3624NaturalPin?: Ibm3624NaturalPin;
  Ibm3624PinFromOffset?: Ibm3624PinFromOffset;
  Ibm3624PinOffset?: Ibm3624PinOffset;
  Ibm3624RandomPin?: Ibm3624RandomPin;
  VisaPin?: VisaPin;
  VisaPinVerificationValue?: VisaPinVerificationValue;
}

/** Parameters that are required to generate or verify IBM 3624 natural PIN. */
export interface Ibm3624NaturalPin {
  DecimalizationTable: string;
  PinValidationData: string;
  PinValidationDataPadCharacter: HexString;
}

/** Parameters that are required to generate or verify IBM 3624 PIN from offset. */
export interface Ibm3624PinFromOffset {
  DecimalizationTable: string;
  PinOffset: string;
  PinValidationData: string;
  PinValidationDataPadCharacter: HexString;
}

/** Parameters that are required to generate or verify IBM 3624 PIN offset. */
export interface Ibm3624PinOffset {
  DecimalizationTable: string;
  EncryptedPinBlock: HexString;
  PinValidationData: string;
  PinValidationDataPadCharacter: HexString;
}

/** Parameters that are required to generate or verify IBM 3624 random PIN. */
export interface Ibm3624RandomPin {
  DecimalizationTable: string;
  PinValidationData: string;
  PinValidationDataPadCharacter: HexString;
}

/** Parameters that are required to generate or verify Visa PIN. */
export interface VisaPin {
  PinVerificationKeyIndex: number;
}

/** Parameters that are required to generate or verify a Visa PVV. */
export interface VisaPinVerificationValue {
  EncryptedPinBlock: HexString;
  PinVerificationKeyIndex: number;
}

/** Parameters that are required for PIN data verification. */
export interface PinVerificationAttributes {
  Ibm3624Pin?: Ibm3624PinVerification;
  VisaPin?: VisaPinVerification;
}

/** Parameters that are required to verify an IBM 3624 PIN. */
export interface Ibm3624PinVerification {
  DecimalizationTable: string;
  PinOffset: string;
  PinValidationData: string;
  PinValidationDataPadCharacter: HexString;
}

/** Parameters that are required to verify a Visa PIN. */
export interface VisaPinVerification {
  PinVerificationKeyIndex: number;
  VerificationValue: string;
}

/** Card data parameters for CVV/CVV2, dCVV/dCVV2 or CSC generation. */
export interface CardGenerationAttributes {
  AmexCardSecurityCodeVersion1?: AmexCardSecurityCodeVersion1;
  AmexCardSecurityCodeVersion2?: AmexCardSecurityCodeVersion2;
  CardHolderVerificationValue?: CardHolderVerificationValue;
  CardVerificationValue1?: CardVerificationValue1;
  CardVerificationValue2?: CardVerificationValue2;
  DynamicCardVerificationCode?: DynamicCardVerificationCode;
  DynamicCardVerificationValue?: DynamicCardVerificationValue;
}

/** Card data parameters for CVV/CVV2, dCVV/dCVV2 or CSC verification. */
export interface CardVerificationAttributes extends CardGenerationAttributes {
  DiscoverDynamicCardVerificationCode?: DiscoverDynamicCardVerificationCode;
}

/** AMEX CSC version 1 parameters. */
export interface AmexCardSecurityCodeVersion1 {
  CardExpiryDate: string;
}

/** AMEX CSC version 2 parameters. */
export interface AmexCardSecurityCodeVersion2 {
  CardExpiryDate: string;
  ServiceCode: string;
}

/** Cardholder verification value parameters. */
export interface CardHolderVerificationValue {
  ApplicationTransactionCounter: HexString;
  PanSequenceNumber: HexString;
  UnpredictableNumber: HexString;
}

/** CVV parameters. */
export interface CardVerificationValue1 {
  CardExpiryDate: string;
  ServiceCode: string;
}

/** CVV2 parameters. */
export interface CardVerificationValue2 {
  CardExpiryDate: string;
}

/** dCVC parameters. */
export interface DynamicCardVerificationCode {
  ApplicationTransactionCounter: HexString;
  PanSequenceNumber: HexString;
  TrackData: HexString;
  UnpredictableNumber: HexString;
}

/** dCVV parameters. */
export interface DynamicCardVerificationValue {
  ApplicationTransactionCounter: HexString;
  CardExpiryDate: string;
  PanSequenceNumber: HexString;
  ServiceCode: string;
}

/** Discover dCVC parameters. */
export interface DiscoverDynamicCardVerificationCode {
  ApplicationTransactionCounter: HexString;
  CardExpiryDate: string;
  UnpredictableNumber: HexString;
}

/** Parameters required for encryption or decryption of data using DUKPT. */
export interface DukptDerivationAttributes {
  DukptKeyDerivationType?: DukptDerivationType;
  DukptKeyVariant?: DukptKeyVariant;
  KeySerialNumber: HexString;
}

/** Parameters that are required for translation between ISO 9564 PIN formats. */
export interface TranslationIsoFormats {
  IsoFormat0?: { PrimaryAccountNumber: PrimaryAccountNumber };
  IsoFormat1?: JsonObject;
  IsoFormat3?: { PrimaryAccountNumber: PrimaryAccountNumber };
  IsoFormat4?: { PrimaryAccountNumber: PrimaryAccountNumber };
}

/** Session key derivation parameters for ARQC verification. */
export interface SessionKeyDerivation {
  Amex?: { PanSequenceNumber: HexString; PrimaryAccountNumber: PrimaryAccountNumber };
  Emv2000?: {
    ApplicationTransactionCounter: HexString;
    PanSequenceNumber: HexString;
    PrimaryAccountNumber: PrimaryAccountNumber;
  };
  EmvCommon?: {
    ApplicationTransactionCounter: HexString;
    PanSequenceNumber: HexString;
    PrimaryAccountNumber: PrimaryAccountNumber;
  };
  Mastercard?: {
    ApplicationTransactionCounter: HexString;
    PanSequenceNumber: HexString;
    PrimaryAccountNumber: PrimaryAccountNumber;
    UnpredictableNumber: HexString;
  };
  Visa?: { PanSequenceNumber: HexString; PrimaryAccountNumber: PrimaryAccountNumber };
}

/** ARPC generation parameters after successful ARQC verification. */
export interface CryptogramAuthResponse {
  ArpcMethod1?: { AuthResponseCode: HexString };
  ArpcMethod2?: { CardStatusUpdate: HexString; ProprietaryAuthenticationData?: HexString };
}

/** Parameters that are required for DUKPT key derivation. */
export interface DukptAttributes {
  DukptDerivationType: DukptDerivationType;
  KeySerialNumber: HexString;
}

/** Parameters that are required to generate, translate or verify PIN data. */
export interface PinData {
  PinOffset?: string;
  VerificationValue?: string;
}

export interface DecryptDataRequest extends JsonObject {
  CipherText: HexString;
  DecryptionAttributes: EncryptionDecryptionAttributes;
}

export interface DecryptDataResponse extends JsonObject {
  KeyArn: string;
  KeyCheckValue: string;
  PlainText: HexString;
}

export interface EncryptDataRequest extends JsonObject {
  EncryptionAttributes: EncryptionDecryptionAttributes;
  PlainText: HexString;
}

export interface EncryptDataResponse extends JsonObject {
  CipherText: HexString;
  KeyArn: string;
  KeyCheckValue: string;
}

export interface GenerateCardValidationDataRequest extends JsonObject {
  GenerationAttributes: CardGenerationAttributes;
  KeyIdentifier: KeyArnOrAlias;
  PrimaryAccountNumber: PrimaryAccountNumber;
  ValidationDataLength?: number;
}

export interface GenerateCardValidationDataResponse extends JsonObject {
  KeyArn: string;
  KeyCheckValue: string;
  ValidationData: string;
}

export interface GenerateMacRequest extends JsonObject {
  GenerationAttributes: MacAttributes;
  KeyIdentifier: KeyArnOrAlias;
  MacLength?: number;
  MessageData: HexString;
}

export interface GenerateMacResponse extends JsonObject {
  KeyArn: string;
  KeyCheckValue: string;
  Mac: HexString;
}

export interface GeneratePinDataRequest extends JsonObject {
  EncryptionKeyIdentifier: KeyArnOrAlias;
  GenerationAttributes: PinGenerationAttributes;
  GenerationKeyIdentifier: KeyArnOrAlias;
  PinBlockFormat: PinBlockFormat;
  PinDataLength?: number;
  PrimaryAccountNumber: PrimaryAccountNumber;
}

export interface GeneratePinDataResponse extends JsonObject {
  EncryptedPinBlock: HexString;
  EncryptionKeyArn: string;
  EncryptionKeyCheckValue: string;
  GenerationKeyArn: string;
  GenerationKeyCheckValue: string;
  PinData: PinData;
}

/** ISO 9564 PIN block format supported for PIN data operations. */
export type PinBlockFormat = "ISO_FORMAT_0" | "ISO_FORMAT_3";

export interface ReEncryptDataRequest extends JsonObject {
  CipherText: HexString;
  IncomingEncryptionAttributes: { Dukpt?: DukptEncryptionAttributes; Symmetric?: SymmetricEncryptionAttributes };
  OutgoingEncryptionAttributes: { Dukpt?: DukptEncryptionAttributes; Symmetric?: SymmetricEncryptionAttributes };
  OutgoingKeyIdentifier: KeyArnOrAlias;
}

export interface ReEncryptDataResponse extends JsonObject {
  CipherText: HexString;
  KeyArn: string;
  KeyCheckValue: string;
}

export interface TranslatePinDataRequest extends JsonObject {
  EncryptedPinBlock: HexString;
  IncomingDukptAttributes?: DukptDerivationAttributes;
  IncomingKeyIdentifier: KeyArnOrAlias;
  IncomingTranslationAttributes: TranslationIsoFormats;
  OutgoingDukptAttributes?: DukptDerivationAttributes;
  OutgoingKeyIdentifier: KeyArnOrAlias;
  OutgoingTranslationAttributes: TranslationIsoFormats;
}

export interface TranslatePinDataResponse extends JsonObject {
  KeyArn: string;
  KeyCheckValue: string;
  PinBlock: HexString;
}

export interface VerifyAuthRequestCryptogramRequest extends JsonObject {
  AuthRequestCryptogram: HexString;
  AuthResponseAttributes?: CryptogramAuthResponse;
  KeyIdentifier: KeyArnOrAlias;
  MajorKeyDerivationMode: "EMV_OPTION_A" | "EMV_OPTION_B";
  SessionKeyDerivationAttributes: SessionKeyDerivation;
  TransactionData: HexString;
}

export interface VerifyAuthRequestCryptogramResponse extends JsonObject {
  AuthResponseValue?: HexString;
  KeyArn: string;
  KeyCheckValue: string;
}

export interface VerifyCardValidationDataRequest extends JsonObject {
  KeyIdentifier: KeyArnOrAlias;
  PrimaryAccountNumber: PrimaryAccountNumber;
  ValidationData: string;
  VerificationAttributes: CardVerificationAttributes;
}

export interface VerifyCardValidationDataResponse extends JsonObject {
  KeyArn: string;
  KeyCheckValue: string;
}

export interface VerifyMacRequest extends JsonObject {
  KeyIdentifier: KeyArnOrAlias;
  Mac: HexString;
  MacLength?: number;
  MessageData: HexString;
  VerificationAttributes: MacAttributes;
}

export interface VerifyMacResponse extends JsonObject {
  KeyArn: string;
  KeyCheckValue: string;
}

export interface VerifyPinDataRequest extends JsonObject {
  DukptAttributes?: DukptAttributes;
  EncryptedPinBlock: HexString;
  EncryptionKeyIdentifier: KeyArnOrAlias;
  PinBlockFormat: PinBlockFormat;
  PinDataLength?: number;
  PrimaryAccountNumber: PrimaryAccountNumber;
  VerificationAttributes: PinVerificationAttributes;
  VerificationKeyIdentifier: KeyArnOrAlias;
}

export interface VerifyPinDataResponse extends JsonObject {
  EncryptionKeyArn: string;
  EncryptionKeyCheckValue: string;
  VerificationKeyArn: string;
  VerificationKeyCheckValue: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/keys/{KeyIdentifier}/decrypt", operationId: "DecryptData" },
  { method: "POST", path: "/keys/{KeyIdentifier}/encrypt", operationId: "EncryptData" },
  { method: "POST", path: "/cardvalidationdata/generate", operationId: "GenerateCardValidationData" },
  { method: "POST", path: "/mac/generate", operationId: "GenerateMac" },
  { method: "POST", path: "/pindata/generate", operationId: "GeneratePinData" },
  { method: "POST", path: "/keys/{IncomingKeyIdentifier}/reencrypt", operationId: "ReEncryptData" },
  { method: "POST", path: "/pindata/translate", operationId: "TranslatePinData" },
  { method: "POST", path: "/cryptogram/verify", operationId: "VerifyAuthRequestCryptogram" },
  { method: "POST", path: "/cardvalidationdata/verify", operationId: "VerifyCardValidationData" },
  { method: "POST", path: "/mac/verify", operationId: "VerifyMac" },
  { method: "POST", path: "/pindata/verify", operationId: "VerifyPinData" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Payment Cryptography Data Plane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class PaymentCryptographyDataClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PaymentCryptographyDataClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://dataplane.payment-cryptography.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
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
        headers.set("X-Amz-Target", `PaymentCryptographyData.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new PaymentCryptographyDataApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PaymentCryptographyDataApiError) {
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

  /** Decrypts ciphertext data to plaintext using symmetric, asymmetric or DUKPT keys. */
  decryptData(
    keyIdentifier: string,
    body: DecryptDataRequest,
    options?: RequestOptions
  ): Promise<DecryptDataResponse> {
    const path = fillPath("/keys/{KeyIdentifier}/decrypt", { KeyIdentifier: keyIdentifier });
    return this.request<DecryptDataResponse>("DecryptData", path, body, options);
  }

  /** Encrypts plaintext data to ciphertext using symmetric, asymmetric or DUKPT keys. */
  encryptData(
    keyIdentifier: string,
    body: EncryptDataRequest,
    options?: RequestOptions
  ): Promise<EncryptDataResponse> {
    const path = fillPath("/keys/{KeyIdentifier}/encrypt", { KeyIdentifier: keyIdentifier });
    return this.request<EncryptDataResponse>("EncryptData", path, body, options);
  }

  /** Generates card-related validation data such as CVV, dCVV or CSC. */
  generateCardValidationData(
    body: GenerateCardValidationDataRequest,
    options?: RequestOptions
  ): Promise<GenerateCardValidationDataResponse> {
    return this.request<GenerateCardValidationDataResponse>(
      "GenerateCardValidationData",
      "/cardvalidationdata/generate",
      body,
      options
    );
  }

  /** Generates a Message Authentication Code cryptogram. */
  generateMac(body: GenerateMacRequest, options?: RequestOptions): Promise<GenerateMacResponse> {
    return this.request<GenerateMacResponse>("GenerateMac", "/mac/generate", body, options);
  }

  /** Generates PIN-related data such as PIN, PVV, PIN block and PIN offset. */
  generatePinData(
    body: GeneratePinDataRequest,
    options?: RequestOptions
  ): Promise<GeneratePinDataResponse> {
    return this.request<GeneratePinDataResponse>(
      "GeneratePinData",
      "/pindata/generate",
      body,
      options
    );
  }

  /** Re-encrypts ciphertext under a different encryption key. */
  reEncryptData(
    incomingKeyIdentifier: string,
    body: ReEncryptDataRequest,
    options?: RequestOptions
  ): Promise<ReEncryptDataResponse> {
    const path = fillPath("/keys/{IncomingKeyIdentifier}/reencrypt", {
      IncomingKeyIdentifier: incomingKeyIdentifier,
    });
    return this.request<ReEncryptDataResponse>("ReEncryptData", path, body, options);
  }

  /** Translates an encrypted PIN block between ISO 9564 formats. */
  translatePinData(
    body: TranslatePinDataRequest,
    options?: RequestOptions
  ): Promise<TranslatePinDataResponse> {
    return this.request<TranslatePinDataResponse>(
      "TranslatePinData",
      "/pindata/translate",
      body,
      options
    );
  }

  /** Verifies an Authorization Request Cryptogram (ARQC) for an EMV chip card. */
  verifyAuthRequestCryptogram(
    body: VerifyAuthRequestCryptogramRequest,
    options?: RequestOptions
  ): Promise<VerifyAuthRequestCryptogramResponse> {
    return this.request<VerifyAuthRequestCryptogramResponse>(
      "VerifyAuthRequestCryptogram",
      "/cryptogram/verify",
      body,
      options
    );
  }

  /** Verifies card-related validation data such as CVV, dCVV or CSC. */
  verifyCardValidationData(
    body: VerifyCardValidationDataRequest,
    options?: RequestOptions
  ): Promise<VerifyCardValidationDataResponse> {
    return this.request<VerifyCardValidationDataResponse>(
      "VerifyCardValidationData",
      "/cardvalidationdata/verify",
      body,
      options
    );
  }

  /** Verifies a Message Authentication Code. */
  verifyMac(body: VerifyMacRequest, options?: RequestOptions): Promise<VerifyMacResponse> {
    return this.request<VerifyMacResponse>("VerifyMac", "/mac/verify", body, options);
  }

  /** Verifies PIN-related data such as PIN and PIN offset. */
  verifyPinData(body: VerifyPinDataRequest, options?: RequestOptions): Promise<VerifyPinDataResponse> {
    return this.request<VerifyPinDataResponse>("VerifyPinData", "/pindata/verify", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: PaymentCryptographyDataClientConfig = {}
): PaymentCryptographyDataClient {
  return new PaymentCryptographyDataClient(config);
}
