/**
 * Zero-dependency TypeScript SDK for AWS Key Management Service (2014-11-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. KMS speaks
 * the AWS JSON 1.1 protocol: every operation is an HTTP POST whose action is
 * named by the `X-Amz-Target` header. Each operation maps 1:1 to an entry of
 * the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-kms-2014-11-01-openapi.json`.
 */
import { resolveSameOrigin } from "./url";
import {
  assertSafeJson,
  redactSecrets,
  safeErrorMessage,
  safeJsonStringify,
  setHeader,
} from "./guard";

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

/** Configuration for {@link KmsClient}. */
export interface KmsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from KMS. */
export class KmsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "KmsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "TrentService";

/** Builds the regional KMS endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://kms.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Metadata about a KMS key. */
export interface KeyMetadata extends JsonObject {
  AWSAccountId?: string;
  KeyId?: string;
  Arn?: string;
  CreationDate?: number;
  Enabled?: boolean;
  Description?: string;
  KeyUsage?: string;
  KeyState?: string;
  DeletionDate?: number;
  ValidTo?: number;
  Origin?: string;
  KeyManager?: string;
  CustomerMasterKeySpec?: string;
  KeySpec?: string;
  EncryptionAlgorithms?: string[];
  SigningAlgorithms?: string[];
  MultiRegion?: boolean;
  MultiRegionConfiguration?: JsonObject;
  PendingDeletionWindowInDays?: number;
  MacAlgorithms?: string[];
  CustomKeyStoreId?: string;
  CloudHsmClusterId?: string;
  ExpirationModel?: string;
  XksKeyConfiguration?: JsonObject;
}

/** A tag key/value pair attached to a KMS key. */
export interface Tag extends JsonObject {
  TagKey: string;
  TagValue: string;
}

/** A grant entry returned by the grant listing operations. */
export interface GrantListEntry extends JsonObject {
  KeyId?: string;
  GrantId?: string;
  Name?: string;
  CreationDate?: number;
  GranteePrincipal?: string;
  RetiringPrincipal?: string;
  IssuingAccount?: string;
  Operations?: string[];
  Constraints?: JsonObject;
}

/** An alias entry returned by ListAliases. */
export interface AliasListEntry extends JsonObject {
  AliasName?: string;
  AliasArn?: string;
  TargetKeyId?: string;
  CreationDate?: number;
  LastUpdatedDate?: number;
}

/** A key entry returned by ListKeys. */
export interface KeyListEntry extends JsonObject {
  KeyId?: string;
  KeyArn?: string;
}

/** A custom key store entry returned by DescribeCustomKeyStores. */
export interface CustomKeyStoresListEntry extends JsonObject {
  CustomKeyStoreId?: string;
  CustomKeyStoreName?: string;
  CloudHsmClusterId?: string;
  TrustAnchorCertificate?: string;
  ConnectionState?: string;
  ConnectionErrorCode?: string;
  CreationDate?: number;
  CustomKeyStoreType?: string;
  XksProxyConfiguration?: JsonObject;
}

/** An encryption-context map: non-secret additional authenticated data. */
export type EncryptionContext = Record<string, string>;

export interface CancelKeyDeletionRequest extends JsonObject {
  KeyId: string;
}
export interface CancelKeyDeletionResponse extends JsonObject {
  KeyId?: string;
}

export interface ConnectCustomKeyStoreRequest extends JsonObject {
  CustomKeyStoreId: string;
}
export type ConnectCustomKeyStoreResponse = JsonObject;

export interface CreateAliasRequest extends JsonObject {
  AliasName: string;
  TargetKeyId: string;
}
export type CreateAliasResponse = JsonObject;

export interface CreateCustomKeyStoreRequest extends JsonObject {
  CustomKeyStoreName: string;
  CloudHsmClusterId?: string;
  TrustAnchorCertificate?: string;
  KeyStorePassword?: string;
  CustomKeyStoreType?: string;
  XksProxyUriEndpoint?: string;
  XksProxyUriPath?: string;
  XksProxyVpcEndpointServiceName?: string;
  XksProxyAuthenticationCredential?: JsonObject;
  XksProxyConnectivity?: string;
}
export interface CreateCustomKeyStoreResponse extends JsonObject {
  CustomKeyStoreId?: string;
}

export interface CreateGrantRequest extends JsonObject {
  KeyId: string;
  GranteePrincipal: string;
  RetiringPrincipal?: string;
  Operations: string[];
  Constraints?: JsonObject;
  GrantTokens?: string[];
  Name?: string;
  DryRun?: boolean;
}
export interface CreateGrantResponse extends JsonObject {
  GrantToken?: string;
  GrantId?: string;
}

export interface CreateKeyRequest extends JsonObject {
  Policy?: string;
  Description?: string;
  KeyUsage?: string;
  CustomerMasterKeySpec?: string;
  KeySpec?: string;
  Origin?: string;
  CustomKeyStoreId?: string;
  BypassPolicyLockoutSafetyCheck?: boolean;
  Tags?: Tag[];
  MultiRegion?: boolean;
  XksKeyId?: string;
}
export interface CreateKeyResponse extends JsonObject {
  KeyMetadata?: KeyMetadata;
}

export interface DecryptRequest extends JsonObject {
  CiphertextBlob: string;
  EncryptionContext?: EncryptionContext;
  GrantTokens?: string[];
  KeyId?: string;
  EncryptionAlgorithm?: string;
  Recipient?: JsonObject;
  DryRun?: boolean;
}
export interface DecryptResponse extends JsonObject {
  KeyId?: string;
  Plaintext?: string;
  EncryptionAlgorithm?: string;
  CiphertextForRecipient?: string;
}

export interface DeleteAliasRequest extends JsonObject {
  AliasName: string;
}
export type DeleteAliasResponse = JsonObject;

export interface DeleteCustomKeyStoreRequest extends JsonObject {
  CustomKeyStoreId: string;
}
export type DeleteCustomKeyStoreResponse = JsonObject;

export interface DeleteImportedKeyMaterialRequest extends JsonObject {
  KeyId: string;
}
export type DeleteImportedKeyMaterialResponse = JsonObject;

export interface DescribeCustomKeyStoresRequest extends JsonObject {
  CustomKeyStoreId?: string;
  CustomKeyStoreName?: string;
  Limit?: number;
  Marker?: string;
}
export interface DescribeCustomKeyStoresResponse extends JsonObject {
  CustomKeyStores?: CustomKeyStoresListEntry[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface DescribeKeyRequest extends JsonObject {
  KeyId: string;
  GrantTokens?: string[];
}
export interface DescribeKeyResponse extends JsonObject {
  KeyMetadata?: KeyMetadata;
}

export interface DisableKeyRequest extends JsonObject {
  KeyId: string;
}
export type DisableKeyResponse = JsonObject;

export interface DisableKeyRotationRequest extends JsonObject {
  KeyId: string;
}
export type DisableKeyRotationResponse = JsonObject;

export interface DisconnectCustomKeyStoreRequest extends JsonObject {
  CustomKeyStoreId: string;
}
export type DisconnectCustomKeyStoreResponse = JsonObject;

export interface EnableKeyRequest extends JsonObject {
  KeyId: string;
}
export type EnableKeyResponse = JsonObject;

export interface EnableKeyRotationRequest extends JsonObject {
  KeyId: string;
  RotationPeriodInDays?: number;
}
export type EnableKeyRotationResponse = JsonObject;

export interface EncryptRequest extends JsonObject {
  KeyId: string;
  Plaintext: string;
  EncryptionContext?: EncryptionContext;
  GrantTokens?: string[];
  EncryptionAlgorithm?: string;
  DryRun?: boolean;
}
export interface EncryptResponse extends JsonObject {
  CiphertextBlob?: string;
  KeyId?: string;
  EncryptionAlgorithm?: string;
}

export interface GenerateDataKeyRequest extends JsonObject {
  KeyId: string;
  EncryptionContext?: EncryptionContext;
  NumberOfBytes?: number;
  KeySpec?: string;
  GrantTokens?: string[];
  Recipient?: JsonObject;
  DryRun?: boolean;
}
export interface GenerateDataKeyResponse extends JsonObject {
  CiphertextBlob?: string;
  Plaintext?: string;
  KeyId?: string;
  CiphertextForRecipient?: string;
}

export interface GenerateDataKeyPairRequest extends JsonObject {
  EncryptionContext?: EncryptionContext;
  KeyId: string;
  KeyPairSpec: string;
  GrantTokens?: string[];
  Recipient?: JsonObject;
  DryRun?: boolean;
}
export interface GenerateDataKeyPairResponse extends JsonObject {
  PrivateKeyCiphertextBlob?: string;
  PrivateKeyPlaintext?: string;
  PublicKey?: string;
  KeyId?: string;
  KeyPairSpec?: string;
  CiphertextForRecipient?: string;
}

export interface GenerateDataKeyPairWithoutPlaintextRequest extends JsonObject {
  EncryptionContext?: EncryptionContext;
  KeyId: string;
  KeyPairSpec: string;
  GrantTokens?: string[];
  DryRun?: boolean;
}
export interface GenerateDataKeyPairWithoutPlaintextResponse extends JsonObject {
  PrivateKeyCiphertextBlob?: string;
  PublicKey?: string;
  KeyId?: string;
  KeyPairSpec?: string;
}

export interface GenerateDataKeyWithoutPlaintextRequest extends JsonObject {
  KeyId: string;
  EncryptionContext?: EncryptionContext;
  KeySpec?: string;
  NumberOfBytes?: number;
  GrantTokens?: string[];
  DryRun?: boolean;
}
export interface GenerateDataKeyWithoutPlaintextResponse extends JsonObject {
  CiphertextBlob?: string;
  KeyId?: string;
}

export interface GenerateMacRequest extends JsonObject {
  Message: string;
  KeyId: string;
  MacAlgorithm: string;
  GrantTokens?: string[];
  DryRun?: boolean;
}
export interface GenerateMacResponse extends JsonObject {
  Mac?: string;
  MacAlgorithm?: string;
  KeyId?: string;
}

export interface GenerateRandomRequest extends JsonObject {
  NumberOfBytes?: number;
  CustomKeyStoreId?: string;
  Recipient?: JsonObject;
}
export interface GenerateRandomResponse extends JsonObject {
  Plaintext?: string;
  CiphertextForRecipient?: string;
}

export interface GetKeyPolicyRequest extends JsonObject {
  KeyId: string;
  PolicyName: string;
}
export interface GetKeyPolicyResponse extends JsonObject {
  Policy?: string;
}

export interface GetKeyRotationStatusRequest extends JsonObject {
  KeyId: string;
}
export interface GetKeyRotationStatusResponse extends JsonObject {
  KeyRotationEnabled?: boolean;
  RotationPeriodInDays?: number;
  NextRotationDate?: number;
  OnDemandRotationStartDate?: number;
}

export interface GetParametersForImportRequest extends JsonObject {
  KeyId: string;
  WrappingAlgorithm: string;
  WrappingKeySpec: string;
}
export interface GetParametersForImportResponse extends JsonObject {
  KeyId?: string;
  ImportToken?: string;
  PublicKey?: string;
  ParametersValidTo?: number;
}

export interface GetPublicKeyRequest extends JsonObject {
  KeyId: string;
  GrantTokens?: string[];
}
export interface GetPublicKeyResponse extends JsonObject {
  KeyId?: string;
  PublicKey?: string;
  CustomerMasterKeySpec?: string;
  KeySpec?: string;
  KeyUsage?: string;
  EncryptionAlgorithms?: string[];
  SigningAlgorithms?: string[];
}

export interface ImportKeyMaterialRequest extends JsonObject {
  KeyId: string;
  ImportToken: string;
  EncryptedKeyMaterial: string;
  ValidTo?: number;
  ExpirationModel?: string;
}
export type ImportKeyMaterialResponse = JsonObject;

export interface ListAliasesRequest extends JsonObject {
  KeyId?: string;
  Limit?: number;
  Marker?: string;
}
export interface ListAliasesResponse extends JsonObject {
  Aliases?: AliasListEntry[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface ListGrantsRequest extends JsonObject {
  Limit?: number;
  Marker?: string;
  KeyId: string;
  GrantId?: string;
  GranteePrincipal?: string;
}
export interface ListGrantsResponse extends JsonObject {
  Grants?: GrantListEntry[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface ListKeyPoliciesRequest extends JsonObject {
  KeyId: string;
  Limit?: number;
  Marker?: string;
}
export interface ListKeyPoliciesResponse extends JsonObject {
  PolicyNames?: string[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface ListKeysRequest extends JsonObject {
  Limit?: number;
  Marker?: string;
}
export interface ListKeysResponse extends JsonObject {
  Keys?: KeyListEntry[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface ListResourceTagsRequest extends JsonObject {
  KeyId: string;
  Limit?: number;
  Marker?: string;
}
export interface ListResourceTagsResponse extends JsonObject {
  Tags?: Tag[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface ListRetirableGrantsRequest extends JsonObject {
  Limit?: number;
  Marker?: string;
  RetiringPrincipal: string;
}
export interface ListRetirableGrantsResponse extends JsonObject {
  Grants?: GrantListEntry[];
  NextMarker?: string;
  Truncated?: boolean;
}

export interface PutKeyPolicyRequest extends JsonObject {
  KeyId: string;
  PolicyName: string;
  Policy: string;
  BypassPolicyLockoutSafetyCheck?: boolean;
}
export type PutKeyPolicyResponse = JsonObject;

export interface ReEncryptRequest extends JsonObject {
  CiphertextBlob: string;
  SourceEncryptionContext?: EncryptionContext;
  SourceKeyId?: string;
  DestinationKeyId: string;
  DestinationEncryptionContext?: EncryptionContext;
  SourceEncryptionAlgorithm?: string;
  DestinationEncryptionAlgorithm?: string;
  GrantTokens?: string[];
  DryRun?: boolean;
}
export interface ReEncryptResponse extends JsonObject {
  CiphertextBlob?: string;
  SourceKeyId?: string;
  KeyId?: string;
  SourceEncryptionAlgorithm?: string;
  DestinationEncryptionAlgorithm?: string;
}

export interface ReplicateKeyRequest extends JsonObject {
  KeyId: string;
  ReplicaRegion: string;
  Policy?: string;
  BypassPolicyLockoutSafetyCheck?: boolean;
  Description?: string;
  Tags?: Tag[];
}
export interface ReplicateKeyResponse extends JsonObject {
  ReplicaKeyMetadata?: KeyMetadata;
  ReplicaPolicy?: string;
  ReplicaTags?: Tag[];
}

export interface RetireGrantRequest extends JsonObject {
  GrantToken?: string;
  KeyId?: string;
  GrantId?: string;
  DryRun?: boolean;
}
export type RetireGrantResponse = JsonObject;

export interface RevokeGrantRequest extends JsonObject {
  KeyId: string;
  GrantId: string;
  DryRun?: boolean;
}
export type RevokeGrantResponse = JsonObject;

export interface ScheduleKeyDeletionRequest extends JsonObject {
  KeyId: string;
  PendingWindowInDays?: number;
}
export interface ScheduleKeyDeletionResponse extends JsonObject {
  KeyId?: string;
  DeletionDate?: number;
  KeyState?: string;
  PendingWindowInDays?: number;
}

export interface SignRequest extends JsonObject {
  KeyId: string;
  Message: string;
  MessageType?: string;
  GrantTokens?: string[];
  SigningAlgorithm: string;
  DryRun?: boolean;
}
export interface SignResponse extends JsonObject {
  KeyId?: string;
  Signature?: string;
  SigningAlgorithm?: string;
}

export interface TagResourceRequest extends JsonObject {
  KeyId: string;
  Tags: Tag[];
}
export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  KeyId: string;
  TagKeys: string[];
}
export type UntagResourceResponse = JsonObject;

export interface UpdateAliasRequest extends JsonObject {
  AliasName: string;
  TargetKeyId: string;
}
export type UpdateAliasResponse = JsonObject;

export interface UpdateCustomKeyStoreRequest extends JsonObject {
  CustomKeyStoreId: string;
  NewCustomKeyStoreName?: string;
  KeyStorePassword?: string;
  CloudHsmClusterId?: string;
  XksProxyUriEndpoint?: string;
  XksProxyUriPath?: string;
  XksProxyVpcEndpointServiceName?: string;
  XksProxyAuthenticationCredential?: JsonObject;
  XksProxyConnectivity?: string;
}
export type UpdateCustomKeyStoreResponse = JsonObject;

export interface UpdateKeyDescriptionRequest extends JsonObject {
  KeyId: string;
  Description: string;
}
export type UpdateKeyDescriptionResponse = JsonObject;

export interface UpdatePrimaryRegionRequest extends JsonObject {
  KeyId: string;
  PrimaryRegion: string;
}
export type UpdatePrimaryRegionResponse = JsonObject;

export interface VerifyRequest extends JsonObject {
  KeyId: string;
  Message: string;
  MessageType?: string;
  Signature: string;
  SigningAlgorithm: string;
  GrantTokens?: string[];
  DryRun?: boolean;
}
export interface VerifyResponse extends JsonObject {
  KeyId?: string;
  SignatureValid?: boolean;
  SigningAlgorithm?: string;
}

export interface VerifyMacRequest extends JsonObject {
  Message: string;
  KeyId: string;
  MacAlgorithm: string;
  Mac: string;
  GrantTokens?: string[];
  DryRun?: boolean;
}
export interface VerifyMacResponse extends JsonObject {
  KeyId?: string;
  MacValid?: boolean;
  MacAlgorithm?: string;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CancelKeyDeletion",
  "ConnectCustomKeyStore",
  "CreateAlias",
  "CreateCustomKeyStore",
  "CreateGrant",
  "CreateKey",
  "Decrypt",
  "DeleteAlias",
  "DeleteCustomKeyStore",
  "DeleteImportedKeyMaterial",
  "DescribeCustomKeyStores",
  "DescribeKey",
  "DisableKey",
  "DisableKeyRotation",
  "DisconnectCustomKeyStore",
  "EnableKey",
  "EnableKeyRotation",
  "Encrypt",
  "GenerateDataKey",
  "GenerateDataKeyPair",
  "GenerateDataKeyPairWithoutPlaintext",
  "GenerateDataKeyWithoutPlaintext",
  "GenerateMac",
  "GenerateRandom",
  "GetKeyPolicy",
  "GetKeyRotationStatus",
  "GetParametersForImport",
  "GetPublicKey",
  "ImportKeyMaterial",
  "ListAliases",
  "ListGrants",
  "ListKeyPolicies",
  "ListKeys",
  "ListResourceTags",
  "ListRetirableGrants",
  "PutKeyPolicy",
  "ReEncrypt",
  "ReplicateKey",
  "RetireGrant",
  "RevokeGrant",
  "ScheduleKeyDeletion",
  "Sign",
  "TagResource",
  "UntagResource",
  "UpdateAlias",
  "UpdateCustomKeyStore",
  "UpdateKeyDescription",
  "UpdatePrimaryRegion",
  "Verify",
  "VerifyMac",
] as const;

/** An operation id supported by this SDK. */
export type KmsOperation = (typeof OPERATION_IDS)[number];

const OPERATION_SET: ReadonlySet<string> = new Set<string>(OPERATION_IDS);

/** Returns true when `operationId` is a KMS operation this SDK implements. */
export function isOperationId(operationId: string): operationId is KmsOperation {
  return OPERATION_SET.has(operationId);
}

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  if (!isOperationId(operationId)) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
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

/** Runtime shape of a generated operation method. */
type OperationMethod = (
  this: KmsClient,
  input?: JsonObject,
  options?: RequestOptions
) => Promise<unknown>;

/**
 * Client for the AWS Key Management Service API.
 *
 * Transport concerns (origin locking, header validation, payload hardening,
 * timeouts, abort signals, retry with backoff) live in one place; the 50
 * endpoint methods are installed on the prototype from {@link OPERATION_IDS}
 * so the bundle carries a single compact route table instead of 50
 * near-identical wrappers.
 */
export class KmsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  static {
    const proto = KmsClient.prototype as unknown as Record<string, OperationMethod>;
    for (const operationId of OPERATION_IDS) {
      proto[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
        this: KmsClient,
        input: JsonObject = {},
        options?: RequestOptions
      ): Promise<unknown> {
        return this.invoke(operationId, input, options);
      };
    }
  }

  constructor(config: KmsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json" };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      setHeader(new Headers(), name, value);
      this.defaultHeaders[name] = value;
    }
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async invoke<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(targetPath(operationId));
    const payload = safeJsonStringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          setHeader(headers, key, value);
        }
        setHeader(headers, "Content-Type", JSON_CONTENT_TYPE);
        setHeader(headers, "X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          setHeader(headers, key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new KmsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        if (error instanceof KmsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw new Error(safeErrorMessage(error, `Request failed for ${operationId}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new KmsApiError(`Retries exhausted for ${operationId}`, 0, undefined);
  }
}

/** Guards a request payload before it is handed to a client method. */
export function assertRequestPayload(body: JsonObject): JsonObject {
  assertSafeJson(body);
  return body;
}

/** Typed operation surface installed on {@link KmsClient} at load time. */
export interface KmsClient {
  cancelKeyDeletion(
    input: CancelKeyDeletionRequest,
    options?: RequestOptions
  ): Promise<CancelKeyDeletionResponse>;
  connectCustomKeyStore(
    input: ConnectCustomKeyStoreRequest,
    options?: RequestOptions
  ): Promise<ConnectCustomKeyStoreResponse>;
  createAlias(input: CreateAliasRequest, options?: RequestOptions): Promise<CreateAliasResponse>;
  createCustomKeyStore(
    input: CreateCustomKeyStoreRequest,
    options?: RequestOptions
  ): Promise<CreateCustomKeyStoreResponse>;
  createGrant(input: CreateGrantRequest, options?: RequestOptions): Promise<CreateGrantResponse>;
  createKey(input?: CreateKeyRequest, options?: RequestOptions): Promise<CreateKeyResponse>;
  decrypt(input: DecryptRequest, options?: RequestOptions): Promise<DecryptResponse>;
  deleteAlias(input: DeleteAliasRequest, options?: RequestOptions): Promise<DeleteAliasResponse>;
  deleteCustomKeyStore(
    input: DeleteCustomKeyStoreRequest,
    options?: RequestOptions
  ): Promise<DeleteCustomKeyStoreResponse>;
  deleteImportedKeyMaterial(
    input: DeleteImportedKeyMaterialRequest,
    options?: RequestOptions
  ): Promise<DeleteImportedKeyMaterialResponse>;
  describeCustomKeyStores(
    input?: DescribeCustomKeyStoresRequest,
    options?: RequestOptions
  ): Promise<DescribeCustomKeyStoresResponse>;
  describeKey(input: DescribeKeyRequest, options?: RequestOptions): Promise<DescribeKeyResponse>;
  disableKey(input: DisableKeyRequest, options?: RequestOptions): Promise<DisableKeyResponse>;
  disableKeyRotation(
    input: DisableKeyRotationRequest,
    options?: RequestOptions
  ): Promise<DisableKeyRotationResponse>;
  disconnectCustomKeyStore(
    input: DisconnectCustomKeyStoreRequest,
    options?: RequestOptions
  ): Promise<DisconnectCustomKeyStoreResponse>;
  enableKey(input: EnableKeyRequest, options?: RequestOptions): Promise<EnableKeyResponse>;
  enableKeyRotation(
    input: EnableKeyRotationRequest,
    options?: RequestOptions
  ): Promise<EnableKeyRotationResponse>;
  encrypt(input: EncryptRequest, options?: RequestOptions): Promise<EncryptResponse>;
  generateDataKey(
    input: GenerateDataKeyRequest,
    options?: RequestOptions
  ): Promise<GenerateDataKeyResponse>;
  generateDataKeyPair(
    input: GenerateDataKeyPairRequest,
    options?: RequestOptions
  ): Promise<GenerateDataKeyPairResponse>;
  generateDataKeyPairWithoutPlaintext(
    input: GenerateDataKeyPairWithoutPlaintextRequest,
    options?: RequestOptions
  ): Promise<GenerateDataKeyPairWithoutPlaintextResponse>;
  generateDataKeyWithoutPlaintext(
    input: GenerateDataKeyWithoutPlaintextRequest,
    options?: RequestOptions
  ): Promise<GenerateDataKeyWithoutPlaintextResponse>;
  generateMac(input: GenerateMacRequest, options?: RequestOptions): Promise<GenerateMacResponse>;
  generateRandom(
    input?: GenerateRandomRequest,
    options?: RequestOptions
  ): Promise<GenerateRandomResponse>;
  getKeyPolicy(input: GetKeyPolicyRequest, options?: RequestOptions): Promise<GetKeyPolicyResponse>;
  getKeyRotationStatus(
    input: GetKeyRotationStatusRequest,
    options?: RequestOptions
  ): Promise<GetKeyRotationStatusResponse>;
  getParametersForImport(
    input: GetParametersForImportRequest,
    options?: RequestOptions
  ): Promise<GetParametersForImportResponse>;
  getPublicKey(input: GetPublicKeyRequest, options?: RequestOptions): Promise<GetPublicKeyResponse>;
  importKeyMaterial(
    input: ImportKeyMaterialRequest,
    options?: RequestOptions
  ): Promise<ImportKeyMaterialResponse>;
  listAliases(input?: ListAliasesRequest, options?: RequestOptions): Promise<ListAliasesResponse>;
  listGrants(input: ListGrantsRequest, options?: RequestOptions): Promise<ListGrantsResponse>;
  listKeyPolicies(
    input: ListKeyPoliciesRequest,
    options?: RequestOptions
  ): Promise<ListKeyPoliciesResponse>;
  listKeys(input?: ListKeysRequest, options?: RequestOptions): Promise<ListKeysResponse>;
  listResourceTags(
    input: ListResourceTagsRequest,
    options?: RequestOptions
  ): Promise<ListResourceTagsResponse>;
  listRetirableGrants(
    input: ListRetirableGrantsRequest,
    options?: RequestOptions
  ): Promise<ListRetirableGrantsResponse>;
  putKeyPolicy(input: PutKeyPolicyRequest, options?: RequestOptions): Promise<PutKeyPolicyResponse>;
  reEncrypt(input: ReEncryptRequest, options?: RequestOptions): Promise<ReEncryptResponse>;
  replicateKey(input: ReplicateKeyRequest, options?: RequestOptions): Promise<ReplicateKeyResponse>;
  retireGrant(input?: RetireGrantRequest, options?: RequestOptions): Promise<RetireGrantResponse>;
  revokeGrant(input: RevokeGrantRequest, options?: RequestOptions): Promise<RevokeGrantResponse>;
  scheduleKeyDeletion(
    input: ScheduleKeyDeletionRequest,
    options?: RequestOptions
  ): Promise<ScheduleKeyDeletionResponse>;
  sign(input: SignRequest, options?: RequestOptions): Promise<SignResponse>;
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse>;
  untagResource(
    input: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse>;
  updateAlias(input: UpdateAliasRequest, options?: RequestOptions): Promise<UpdateAliasResponse>;
  updateCustomKeyStore(
    input: UpdateCustomKeyStoreRequest,
    options?: RequestOptions
  ): Promise<UpdateCustomKeyStoreResponse>;
  updateKeyDescription(
    input: UpdateKeyDescriptionRequest,
    options?: RequestOptions
  ): Promise<UpdateKeyDescriptionResponse>;
  updatePrimaryRegion(
    input: UpdatePrimaryRegionRequest,
    options?: RequestOptions
  ): Promise<UpdatePrimaryRegionResponse>;
  verify(input: VerifyRequest, options?: RequestOptions): Promise<VerifyResponse>;
  verifyMac(input: VerifyMacRequest, options?: RequestOptions): Promise<VerifyMacResponse>;
}

/** Creates a client with the given configuration. */
export function createClient(config: KmsClientConfig = {}): KmsClient {
  return new KmsClient(config);
}
