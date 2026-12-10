/**
 * Zero-dependency TypeScript SDK for the AWS Payment Cryptography Control Plane
 * (2021-09-14).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. The service
 * speaks the AWS JSON protocol: every operation is an HTTP POST whose action is
 * named by the `X-Amz-Target` header. Each operation maps 1:1 to an entry of the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-payment-cryptography-2021-09-14-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
}

/** Configuration for {@link PaymentCryptographyClient}. */
export interface PaymentCryptographyClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from the service. */
export class PaymentCryptographyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PaymentCryptographyApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "PaymentCryptographyControlPlane";

/** Builds the regional control plane endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://controlplane.payment-cryptography.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Alias name, always beginning with `alias/`. */
export type AliasName = string;
/** Amazon Resource Name of a key. */
export type KeyArn = string;
/** Identifier accepted by key-scoped operations: key ARN, alias or alias ARN. */
export type KeyArnOrKeyAliasType = string;
/** Resource ARN used by the tagging operations. */
export type ResourceArn = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Token returned by a previous truncated list response. */
export type NextToken = string;

export type KeyAlgorithm =
  | "TDES_2KEY"
  | "TDES_3KEY"
  | "AES_128"
  | "AES_192"
  | "AES_256"
  | "RSA_2048"
  | "RSA_3072"
  | "RSA_4096";

export type KeyClass = "SYMMETRIC_KEY" | "ASYMMETRIC_KEY_PAIR" | "PRIVATE_KEY" | "PUBLIC_KEY";

export type KeyState =
  | "CREATE_IN_PROGRESS"
  | "CREATE_COMPLETE"
  | "DELETE_PENDING"
  | "DELETE_COMPLETE";

export type KeyOrigin = "EXTERNAL" | "AWS_PAYMENT_CRYPTOGRAPHY";

export type KeyCheckValueAlgorithm = "CMAC" | "ANSI_X9_24";

export type KeyMaterialType =
  | "TR34_KEY_BLOCK"
  | "TR31_KEY_BLOCK"
  | "ROOT_PUBLIC_KEY_CERTIFICATE"
  | "TRUSTED_PUBLIC_KEY_CERTIFICATE";

export type WrappedKeyMaterialFormat = "KEY_CRYPTOGRAM" | "TR31_KEY_BLOCK" | "TR34_KEY_BLOCK";

export type Tr34KeyBlockFormat = "X9_TR34_2012";

export type KeyUsage =
  | "TR31_B0_BASE_DERIVATION_KEY"
  | "TR31_C0_CARD_VERIFICATION_KEY"
  | "TR31_D0_SYMMETRIC_DATA_ENCRYPTION_KEY"
  | "TR31_D1_ASYMMETRIC_KEY_FOR_DATA_ENCRYPTION"
  | "TR31_E0_EMV_MKEY_APP_CRYPTOGRAMS"
  | "TR31_E1_EMV_MKEY_CONFIDENTIALITY"
  | "TR31_E2_EMV_MKEY_INTEGRITY"
  | "TR31_E4_EMV_MKEY_DYNAMIC_NUMBERS"
  | "TR31_E5_EMV_MKEY_CARD_PERSONALIZATION"
  | "TR31_E6_EMV_MKEY_OTHER"
  | "TR31_K0_KEY_ENCRYPTION_KEY"
  | "TR31_K1_KEY_BLOCK_PROTECTION_KEY"
  | "TR31_K3_ASYMMETRIC_KEY_FOR_KEY_AGREEMENT"
  | "TR31_M3_ISO_9797_3_MAC_KEY"
  | "TR31_M6_ISO_9797_5_CMAC_KEY"
  | "TR31_M7_HMAC_KEY"
  | "TR31_P0_PIN_ENCRYPTION_KEY"
  | "TR31_P1_PIN_GENERATION_KEY"
  | "TR31_S0_ASYMMETRIC_KEY_FOR_DIGITAL_SIGNATURE"
  | "TR31_V1_IBM3624_PIN_VERIFICATION_KEY"
  | "TR31_V2_VISA_PIN_VERIFICATION_KEY"
  | "TR31_K2_TR34_ASYMMETRIC_KEY";

/** The cryptographic operations permitted with a key. */
export interface KeyModesOfUse extends JsonObject {
  Decrypt?: boolean;
  DeriveKey?: boolean;
  Encrypt?: boolean;
  Generate?: boolean;
  NoRestrictions?: boolean;
  Sign?: boolean;
  Unwrap?: boolean;
  Verify?: boolean;
  Wrap?: boolean;
}

/** Immutable attributes of a key. */
export interface KeyAttributes extends JsonObject {
  KeyAlgorithm: KeyAlgorithm;
  KeyClass: KeyClass;
  KeyModesOfUse: KeyModesOfUse;
  KeyUsage: KeyUsage;
}

/** A tag key/value pair. */
export interface Tag extends JsonObject {
  Key: string;
  Value?: string;
}

/** One alias entry. */
export interface Alias extends JsonObject {
  AliasName: AliasName;
  KeyArn?: KeyArn;
}

/** Metadata about a key. */
export interface Key extends JsonObject {
  CreateTimestamp: Timestamp;
  DeletePendingTimestamp?: Timestamp;
  DeleteTimestamp?: Timestamp;
  Enabled: boolean;
  Exportable: boolean;
  KeyArn: KeyArn;
  KeyAttributes: KeyAttributes;
  KeyCheckValue: string;
  KeyCheckValueAlgorithm: KeyCheckValueAlgorithm;
  KeyOrigin: KeyOrigin;
  KeyState: KeyState;
  UsageStartTimestamp?: Timestamp;
  UsageStopTimestamp?: Timestamp;
}

/** Abbreviated key metadata returned by ListKeys. */
export interface KeySummary extends JsonObject {
  Enabled: boolean;
  Exportable: boolean;
  KeyArn: KeyArn;
  KeyAttributes: KeyAttributes;
  KeyCheckValue: string;
  KeyState: KeyState;
}

/** A wrapped key block returned by ExportKey. */
export interface WrappedKey extends JsonObject {
  KeyMaterial: string;
  WrappedKeyMaterialFormat: WrappedKeyMaterialFormat;
  WrappingKeyArn: KeyArn;
}

/** TR-31 key block export parameters. */
export interface ExportTr31KeyBlock extends JsonObject {
  WrappingKeyIdentifier: KeyArnOrKeyAliasType;
}

/** TR-34 key block export parameters. */
export interface ExportTr34KeyBlock extends JsonObject {
  CertificateAuthorityPublicKeyIdentifier: KeyArnOrKeyAliasType;
  ExportToken: string;
  KeyBlockFormat: Tr34KeyBlockFormat;
  RandomNonce?: string;
  WrappingKeyCertificate: string;
}

/** Key material export selector. */
export interface ExportKeyMaterial extends JsonObject {
  Tr31KeyBlock?: ExportTr31KeyBlock;
  Tr34KeyBlock?: ExportTr34KeyBlock;
}

/** Root public key certificate import parameters. */
export interface RootCertificatePublicKey extends JsonObject {
  KeyAttributes: KeyAttributes;
  PublicKeyCertificate: string;
}

/** TR-31 key block import parameters. */
export interface ImportTr31KeyBlock extends JsonObject {
  WrappedKeyBlock: string;
  WrappingKeyIdentifier: KeyArnOrKeyAliasType;
}

/** TR-34 key block import parameters. */
export interface ImportTr34KeyBlock extends JsonObject {
  CertificateAuthorityPublicKeyIdentifier: KeyArnOrKeyAliasType;
  ImportToken: string;
  KeyBlockFormat: Tr34KeyBlockFormat;
  RandomNonce?: string;
  SigningKeyCertificate: string;
  WrappedKeyBlock: string;
}

/** Trusted public key certificate import parameters. */
export interface TrustedCertificatePublicKey extends JsonObject {
  CertificateAuthorityPublicKeyIdentifier: KeyArnOrKeyAliasType;
  KeyAttributes: KeyAttributes;
  PublicKeyCertificate: string;
}

/** Key material import selector. */
export interface ImportKeyMaterial extends JsonObject {
  RootCertificatePublicKey?: RootCertificatePublicKey;
  Tr31KeyBlock?: ImportTr31KeyBlock;
  Tr34KeyBlock?: ImportTr34KeyBlock;
  TrustedCertificatePublicKey?: TrustedCertificatePublicKey;
}

export interface CreateAliasInput extends JsonObject {
  AliasName: AliasName;
  KeyArn?: KeyArn;
}
export interface CreateAliasOutput extends JsonObject {
  Alias: Alias;
}

export interface CreateKeyInput extends JsonObject {
  Enabled?: boolean;
  Exportable: boolean;
  KeyAttributes: KeyAttributes;
  KeyCheckValueAlgorithm?: KeyCheckValueAlgorithm;
  Tags?: Tag[];
}
export interface CreateKeyOutput extends JsonObject {
  Key: Key;
}

export interface DeleteAliasInput extends JsonObject {
  AliasName: AliasName;
}
export type DeleteAliasOutput = JsonObject;

export interface DeleteKeyInput extends JsonObject {
  DeleteKeyInDays?: number;
  KeyIdentifier: KeyArnOrKeyAliasType;
}
export interface DeleteKeyOutput extends JsonObject {
  Key: Key;
}

export interface ExportKeyInput extends JsonObject {
  ExportKeyIdentifier: KeyArnOrKeyAliasType;
  KeyMaterial: ExportKeyMaterial;
}
export interface ExportKeyOutput extends JsonObject {
  WrappedKey?: WrappedKey;
}

export interface GetAliasInput extends JsonObject {
  AliasName: AliasName;
}
export interface GetAliasOutput extends JsonObject {
  Alias: Alias;
}

export interface GetKeyInput extends JsonObject {
  KeyIdentifier: KeyArnOrKeyAliasType;
}
export interface GetKeyOutput extends JsonObject {
  Key: Key;
}

export interface GetParametersForExportInput extends JsonObject {
  KeyMaterialType: KeyMaterialType;
  SigningKeyAlgorithm: KeyAlgorithm;
}
export interface GetParametersForExportOutput extends JsonObject {
  ExportToken: string;
  ParametersValidUntilTimestamp: Timestamp;
  SigningKeyAlgorithm: KeyAlgorithm;
  SigningKeyCertificate: string;
  SigningKeyCertificateChain: string;
}

export interface GetParametersForImportInput extends JsonObject {
  KeyMaterialType: KeyMaterialType;
  WrappingKeyAlgorithm: KeyAlgorithm;
}
export interface GetParametersForImportOutput extends JsonObject {
  ImportToken: string;
  ParametersValidUntilTimestamp: Timestamp;
  WrappingKeyAlgorithm: KeyAlgorithm;
  WrappingKeyCertificate: string;
  WrappingKeyCertificateChain: string;
}

export interface GetPublicKeyCertificateInput extends JsonObject {
  KeyIdentifier: KeyArnOrKeyAliasType;
}
export interface GetPublicKeyCertificateOutput extends JsonObject {
  KeyCertificate: string;
  KeyCertificateChain: string;
}

export interface ImportKeyInput extends JsonObject {
  Enabled?: boolean;
  KeyCheckValueAlgorithm?: KeyCheckValueAlgorithm;
  KeyMaterial: ImportKeyMaterial;
  Tags?: Tag[];
}
export interface ImportKeyOutput extends JsonObject {
  Key: Key;
}

export interface ListAliasesInput extends JsonObject {
  MaxResults?: number;
  NextToken?: NextToken;
}
export interface ListAliasesOutput extends JsonObject {
  Aliases: Alias[];
  NextToken?: NextToken;
}

export interface ListKeysInput extends JsonObject {
  KeyState?: KeyState;
  MaxResults?: number;
  NextToken?: NextToken;
}
export interface ListKeysOutput extends JsonObject {
  Keys: KeySummary[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceInput extends JsonObject {
  MaxResults?: number;
  NextToken?: NextToken;
  ResourceArn: ResourceArn;
}
export interface ListTagsForResourceOutput extends JsonObject {
  NextToken?: NextToken;
  Tags: Tag[];
}

export interface RestoreKeyInput extends JsonObject {
  KeyIdentifier: KeyArnOrKeyAliasType;
}
export interface RestoreKeyOutput extends JsonObject {
  Key: Key;
}

export interface StartKeyUsageInput extends JsonObject {
  KeyIdentifier: KeyArnOrKeyAliasType;
}
export interface StartKeyUsageOutput extends JsonObject {
  Key: Key;
}

export interface StopKeyUsageInput extends JsonObject {
  KeyIdentifier: KeyArnOrKeyAliasType;
}
export interface StopKeyUsageOutput extends JsonObject {
  Key: Key;
}

export interface TagResourceInput extends JsonObject {
  ResourceArn: ResourceArn;
  Tags: Tag[];
}
export type TagResourceOutput = JsonObject;

export interface UntagResourceInput extends JsonObject {
  ResourceArn: ResourceArn;
  TagKeys: string[];
}
export type UntagResourceOutput = JsonObject;

export interface UpdateAliasInput extends JsonObject {
  AliasName: AliasName;
  KeyArn?: KeyArn;
}
export interface UpdateAliasOutput extends JsonObject {
  Alias: Alias;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CreateAlias",
  "CreateKey",
  "DeleteAlias",
  "DeleteKey",
  "ExportKey",
  "GetAlias",
  "GetKey",
  "GetParametersForExport",
  "GetParametersForImport",
  "GetPublicKeyCertificate",
  "ImportKey",
  "ListAliases",
  "ListKeys",
  "ListTagsForResource",
  "RestoreKey",
  "StartKeyUsage",
  "StopKeyUsage",
  "TagResource",
  "UntagResource",
  "UpdateAlias",
] as const;

/** An operation id supported by this SDK. */
export type PaymentCryptographyOperation = (typeof OPERATION_IDS)[number];

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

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
 * Client for the AWS Payment Cryptography Control Plane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class PaymentCryptographyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PaymentCryptographyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: RequestOptions["query"]): string {
    return resolveSameOrigin(this.baseUrl, query === undefined ? path : appendQuery(path, query));
  }

  private async invoke<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(targetPath(operationId), options?.query);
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
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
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
        throw new PaymentCryptographyApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PaymentCryptographyApiError) {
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

  /** Creates an alias, a friendly name, for a key. */
  createAlias(input: CreateAliasInput, options?: RequestOptions): Promise<CreateAliasOutput> {
    return this.invoke("CreateAlias", input, options);
  }

  /** Creates a key that is unique in the account and Region. */
  createKey(input: CreateKeyInput, options?: RequestOptions): Promise<CreateKeyOutput> {
    return this.invoke("CreateKey", input, options);
  }

  /** Deletes an alias without affecting the underlying key. */
  deleteAlias(input: DeleteAliasInput, options?: RequestOptions): Promise<DeleteAliasOutput> {
    return this.invoke("DeleteAlias", input, options);
  }

  /** Deletes the key material and metadata associated with a key. */
  deleteKey(input: DeleteKeyInput, options?: RequestOptions): Promise<DeleteKeyOutput> {
    return this.invoke("DeleteKey", input, options);
  }

  /** Exports a key using the TR-34 or TR-31 key export standard. */
  exportKey(input: ExportKeyInput, options?: RequestOptions): Promise<ExportKeyOutput> {
    return this.invoke("ExportKey", input, options);
  }

  /** Gets the key associated with an alias. */
  getAlias(input: GetAliasInput, options?: RequestOptions): Promise<GetAliasOutput> {
    return this.invoke("GetAlias", input, options);
  }

  /** Gets the key material, including immutable and mutable data, for a key. */
  getKey(input: GetKeyInput, options?: RequestOptions): Promise<GetKeyOutput> {
    return this.invoke("GetKey", input, options);
  }

  /** Gets the export token and signing key certificate used to start a TR-34 export. */
  getParametersForExport(
    input: GetParametersForExportInput,
    options?: RequestOptions
  ): Promise<GetParametersForExportOutput> {
    return this.invoke("GetParametersForExport", input, options);
  }

  /** Gets the import token and wrapping key certificate used to start a TR-34 import. */
  getParametersForImport(
    input: GetParametersForImportInput,
    options?: RequestOptions
  ): Promise<GetParametersForImportOutput> {
    return this.invoke("GetParametersForImport", input, options);
  }

  /** Gets the public key certificate of an asymmetric key pair. */
  getPublicKeyCertificate(
    input: GetPublicKeyCertificateInput,
    options?: RequestOptions
  ): Promise<GetPublicKeyCertificateOutput> {
    return this.invoke("GetPublicKeyCertificate", input, options);
  }

  /** Imports keys and public key certificates into the service. */
  importKey(input: ImportKeyInput, options?: RequestOptions): Promise<ImportKeyOutput> {
    return this.invoke("ImportKey", input, options);
  }

  /** Lists the aliases in the caller's account and Region. */
  listAliases(
    input: ListAliasesInput = {},
    options?: RequestOptions
  ): Promise<ListAliasesOutput> {
    return this.invoke("ListAliases", input, {
      ...options,
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken, ...options?.query },
    });
  }

  /** Lists the keys in the caller's account and Region. */
  listKeys(input: ListKeysInput = {}, options?: RequestOptions): Promise<ListKeysOutput> {
    return this.invoke("ListKeys", input, {
      ...options,
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken, ...options?.query },
    });
  }

  /** Lists the tags for a resource. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke("ListTagsForResource", input, {
      ...options,
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken, ...options?.query },
    });
  }

  /** Cancels a scheduled key deletion during the waiting period. */
  restoreKey(input: RestoreKeyInput, options?: RequestOptions): Promise<RestoreKeyOutput> {
    return this.invoke("RestoreKey", input, options);
  }

  /** Enables a key for cryptographic operations. */
  startKeyUsage(input: StartKeyUsageInput, options?: RequestOptions): Promise<StartKeyUsageOutput> {
    return this.invoke("StartKeyUsage", input, options);
  }

  /** Disables a key, making it inactive for cryptographic operations. */
  stopKeyUsage(input: StopKeyUsageInput, options?: RequestOptions): Promise<StopKeyUsageOutput> {
    return this.invoke("StopKeyUsage", input, options);
  }

  /** Adds or edits tags on a key. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.invoke("TagResource", input, options);
  }

  /** Deletes tags from a key. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<UntagResourceOutput> {
    return this.invoke("UntagResource", input, options);
  }

  /** Associates an existing alias with a different key. */
  updateAlias(input: UpdateAliasInput, options?: RequestOptions): Promise<UpdateAliasOutput> {
    return this.invoke("UpdateAlias", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: PaymentCryptographyClientConfig = {}
): PaymentCryptographyClient {
  return new PaymentCryptographyClient(config);
}
