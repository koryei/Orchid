/**
 * Zero-dependency TypeScript SDK for AWS Secrets Manager (2017-10-17).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Secrets
 * Manager speaks the AWS JSON 1.1 protocol: every operation is an HTTP POST
 * whose action is named by the `X-Amz-Target` header. Each operation maps 1:1
 * to an entry of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-secretsmanager-2017-10-17-openapi.json`.
 */
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link SecretsManagerClient}. */
export interface SecretsManagerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from Secrets Manager. */
export class SecretsManagerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SecretsManagerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "secretsmanager";

/** Builds the regional Secrets Manager endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://secretsmanager.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A tag key/value pair attached to a secret. */
export interface Tag extends JsonObject {
  Key?: string;
  Value?: string;
}

/** Replication status of one replica Region. */
export interface ReplicationStatusType extends JsonObject {
  Region?: string;
  KmsKeyId?: string;
  Status?: string;
  StatusMessage?: string;
  LastAccessedDate?: string;
}

/** Rotation schedule configuration. */
export interface RotationRulesType extends JsonObject {
  AutomaticallyAfterDays?: number;
  Duration?: string;
  ScheduleExpression?: string;
}

/** One version of a secret. */
export interface SecretVersionsListEntry extends JsonObject {
  VersionId?: string;
  VersionStages?: string[];
  LastAccessedDate?: string;
  CreatedDate?: string;
  KmsKeyIds?: string[];
}

/** Summary entry returned by ListSecrets. */
export interface SecretListEntry extends JsonObject {
  ARN?: string;
  Name?: string;
  Description?: string;
  KmsKeyId?: string;
  RotationEnabled?: boolean;
  RotationLambdaARN?: string;
  RotationRules?: RotationRulesType;
  LastRotatedDate?: string;
  LastChangedDate?: string;
  LastAccessedDate?: string;
  DeletedDate?: string;
  NextRotationDate?: string;
  Tags?: Tag[];
  SecretVersionsToStages?: Record<string, string[]>;
  OwningService?: string;
  CreatedDate?: string;
  PrimaryRegion?: string;
}

/** Filter used by ListSecrets. */
export interface Filter extends JsonObject {
  Key?: string;
  Values?: string[];
}

/** Region/KMS key pair used when replicating a secret. */
export interface ReplicaRegionType extends JsonObject {
  Region?: string;
  KmsKeyId?: string;
}

/** One validation error returned by ValidateResourcePolicy. */
export interface ValidationErrorsEntry extends JsonObject {
  CheckName?: string;
  ErrorMessage?: string;
}

/** Request shape shared by every operation: a plain JSON object. */
export type OperationInput = JsonObject;

export interface CancelRotateSecretRequest extends JsonObject {
  SecretId: string;
}
export interface CancelRotateSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  VersionId?: string;
}

export interface CreateSecretRequest extends JsonObject {
  Name: string;
  ClientRequestToken?: string;
  Description?: string;
  KmsKeyId?: string;
  SecretBinary?: string;
  SecretString?: string;
  Tags?: Tag[];
  AddReplicaRegions?: ReplicaRegionType[];
  ForceOverwriteReplicaSecret?: boolean;
}
export interface CreateSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  VersionId?: string;
  ReplicationStatus?: ReplicationStatusType[];
}

export interface DeleteResourcePolicyRequest extends JsonObject {
  SecretId: string;
}
export interface DeleteResourcePolicyResponse extends JsonObject {
  ARN?: string;
  Name?: string;
}

export interface DeleteSecretRequest extends JsonObject {
  SecretId: string;
  RecoveryWindowInDays?: number;
  ForceDeleteWithoutRecovery?: boolean;
}
export interface DeleteSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  DeletionDate?: string;
}

export interface DescribeSecretRequest extends JsonObject {
  SecretId: string;
}
export interface DescribeSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  Description?: string;
  KmsKeyId?: string;
  RotationEnabled?: boolean;
  RotationLambdaARN?: string;
  RotationRules?: RotationRulesType;
  LastRotatedDate?: string;
  LastChangedDate?: string;
  LastAccessedDate?: string;
  DeletedDate?: string;
  NextRotationDate?: string;
  Tags?: Tag[];
  VersionIdsToStages?: Record<string, string[]>;
  OwningService?: string;
  CreatedDate?: string;
  PrimaryRegion?: string;
  ReplicationStatus?: ReplicationStatusType[];
}

export interface GetRandomPasswordRequest extends JsonObject {
  PasswordLength?: number;
  ExcludeCharacters?: string;
  ExcludeNumbers?: boolean;
  ExcludePunctuation?: boolean;
  ExcludeUppercase?: boolean;
  ExcludeLowercase?: boolean;
  IncludeSpace?: boolean;
  RequireEachIncludedType?: boolean;
}
export interface GetRandomPasswordResponse extends JsonObject {
  RandomPassword?: string;
}

export interface GetResourcePolicyRequest extends JsonObject {
  SecretId: string;
}
export interface GetResourcePolicyResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  ResourcePolicy?: string;
}

export interface GetSecretValueRequest extends JsonObject {
  SecretId: string;
  VersionId?: string;
  VersionStage?: string;
}
export interface GetSecretValueResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  VersionId?: string;
  SecretBinary?: string;
  SecretString?: string;
  VersionStages?: string[];
  CreatedDate?: string;
}

export interface ListSecretVersionIdsRequest extends JsonObject {
  SecretId: string;
  MaxResults?: number;
  NextToken?: string;
  IncludeDeprecated?: boolean;
}
export interface ListSecretVersionIdsResponse extends JsonObject {
  Versions?: SecretVersionsListEntry[];
  NextToken?: string;
  ARN?: string;
  Name?: string;
}

export interface ListSecretsRequest extends JsonObject {
  IncludePlannedDeletion?: boolean;
  MaxResults?: number;
  NextToken?: string;
  Filters?: Filter[];
  SortOrder?: string;
}
export interface ListSecretsResponse extends JsonObject {
  SecretList?: SecretListEntry[];
  NextToken?: string;
}

export interface PutResourcePolicyRequest extends JsonObject {
  SecretId: string;
  ResourcePolicy: string;
  BlockPublicPolicy?: boolean;
}
export interface PutResourcePolicyResponse extends JsonObject {
  ARN?: string;
  Name?: string;
}

export interface PutSecretValueRequest extends JsonObject {
  SecretId: string;
  ClientRequestToken?: string;
  SecretBinary?: string;
  SecretString?: string;
  VersionStages?: string[];
}
export interface PutSecretValueResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  VersionId?: string;
  VersionStages?: string[];
}

export interface RemoveRegionsFromReplicationRequest extends JsonObject {
  SecretId: string;
  RemoveReplicaRegions: string[];
}
export interface RemoveRegionsFromReplicationResponse extends JsonObject {
  ARN?: string;
  ReplicationStatus?: ReplicationStatusType[];
}

export interface ReplicateSecretToRegionsRequest extends JsonObject {
  SecretId: string;
  AddReplicaRegions: ReplicaRegionType[];
  ForceOverwriteReplicaSecret?: boolean;
}
export interface ReplicateSecretToRegionsResponse extends JsonObject {
  ARN?: string;
  ReplicationStatus?: ReplicationStatusType[];
}

export interface RestoreSecretRequest extends JsonObject {
  SecretId: string;
}
export interface RestoreSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
}

export interface RotateSecretRequest extends JsonObject {
  SecretId: string;
  ClientRequestToken?: string;
  RotationLambdaARN?: string;
  RotationRules?: RotationRulesType;
  RotateImmediately?: boolean;
}
export interface RotateSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  VersionId?: string;
}

export interface StopReplicationToReplicaRequest extends JsonObject {
  SecretId: string;
}
export interface StopReplicationToReplicaResponse extends JsonObject {
  ARN?: string;
}

export interface TagResourceRequest extends JsonObject {
  SecretId: string;
  Tags: Tag[];
}
export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  SecretId: string;
  TagKeys: string[];
}
export type UntagResourceResponse = JsonObject;

export interface UpdateSecretRequest extends JsonObject {
  SecretId: string;
  ClientRequestToken?: string;
  Description?: string;
  KmsKeyId?: string;
  SecretBinary?: string;
  SecretString?: string;
}
export interface UpdateSecretResponse extends JsonObject {
  ARN?: string;
  Name?: string;
  VersionId?: string;
}

export interface UpdateSecretVersionStageRequest extends JsonObject {
  SecretId: string;
  VersionStage: string;
  RemoveFromVersionId?: string;
  MoveToVersionId?: string;
}
export interface UpdateSecretVersionStageResponse extends JsonObject {
  ARN?: string;
  Name?: string;
}

export interface ValidateResourcePolicyRequest extends JsonObject {
  SecretId?: string;
  ResourcePolicy: string;
}
export interface ValidateResourcePolicyResponse extends JsonObject {
  PolicyValidationPassed?: boolean;
  ValidationErrors?: ValidationErrorsEntry[];
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CancelRotateSecret",
  "CreateSecret",
  "DeleteResourcePolicy",
  "DeleteSecret",
  "DescribeSecret",
  "GetRandomPassword",
  "GetResourcePolicy",
  "GetSecretValue",
  "ListSecretVersionIds",
  "ListSecrets",
  "PutResourcePolicy",
  "PutSecretValue",
  "RemoveRegionsFromReplication",
  "ReplicateSecretToRegions",
  "RestoreSecret",
  "RotateSecret",
  "StopReplicationToReplica",
  "TagResource",
  "UntagResource",
  "UpdateSecret",
  "UpdateSecretVersionStage",
  "ValidateResourcePolicy",
] as const;

/** An operation id supported by this SDK. */
export type SecretsManagerOperation = (typeof OPERATION_IDS)[number];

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
 * Client for the AWS Secrets Manager API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SecretsManagerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SecretsManagerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async invoke<T>(operationId: string, body: JsonObject, options?: RequestOptions): Promise<T> {
    const url = this.buildUrl(targetPath(operationId));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external?.aborted === true) {
        controller.abort();
      }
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
        throw new SecretsManagerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SecretsManagerApiError) {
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

  /** Turns off automatic rotation and cancels a rotation in progress. */
  cancelRotateSecret(
    input: CancelRotateSecretRequest,
    options?: RequestOptions
  ): Promise<CancelRotateSecretResponse> {
    return this.invoke("CancelRotateSecret", input, options);
  }

  /** Creates a new secret. */
  createSecret(input: CreateSecretRequest, options?: RequestOptions): Promise<CreateSecretResponse> {
    return this.invoke("CreateSecret", input, options);
  }

  /** Deletes the resource-based policy attached to a secret. */
  deleteResourcePolicy(
    input: DeleteResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteResourcePolicyResponse> {
    return this.invoke("DeleteResourcePolicy", input, options);
  }

  /** Deletes a secret and all of its versions. */
  deleteSecret(input: DeleteSecretRequest, options?: RequestOptions): Promise<DeleteSecretResponse> {
    return this.invoke("DeleteSecret", input, options);
  }

  /** Retrieves the details of a secret without its encrypted value. */
  describeSecret(
    input: DescribeSecretRequest,
    options?: RequestOptions
  ): Promise<DescribeSecretResponse> {
    return this.invoke("DescribeSecret", input, options);
  }

  /** Generates a random password. */
  getRandomPassword(
    input: GetRandomPasswordRequest = {},
    options?: RequestOptions
  ): Promise<GetRandomPasswordResponse> {
    return this.invoke("GetRandomPassword", input, options);
  }

  /** Retrieves the resource-based policy attached to a secret. */
  getResourcePolicy(
    input: GetResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<GetResourcePolicyResponse> {
    return this.invoke("GetResourcePolicy", input, options);
  }

  /** Retrieves the encrypted fields of a secret version. */
  getSecretValue(
    input: GetSecretValueRequest,
    options?: RequestOptions
  ): Promise<GetSecretValueResponse> {
    return this.invoke("GetSecretValue", input, options);
  }

  /** Lists the versions of a secret. */
  listSecretVersionIds(
    input: ListSecretVersionIdsRequest,
    options?: RequestOptions
  ): Promise<ListSecretVersionIdsResponse> {
    return this.invoke("ListSecretVersionIds", input, options);
  }

  /** Lists the secrets stored in the account. */
  listSecrets(input: ListSecretsRequest = {}, options?: RequestOptions): Promise<ListSecretsResponse> {
    return this.invoke("ListSecrets", input, options);
  }

  /** Attaches a resource-based permission policy to a secret. */
  putResourcePolicy(
    input: PutResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<PutResourcePolicyResponse> {
    return this.invoke("PutResourcePolicy", input, options);
  }

  /** Creates a new version of a secret with a new encrypted value. */
  putSecretValue(
    input: PutSecretValueRequest,
    options?: RequestOptions
  ): Promise<PutSecretValueResponse> {
    return this.invoke("PutSecretValue", input, options);
  }

  /** Deletes secret replicas from the Regions you specify. */
  removeRegionsFromReplication(
    input: RemoveRegionsFromReplicationRequest,
    options?: RequestOptions
  ): Promise<RemoveRegionsFromReplicationResponse> {
    return this.invoke("RemoveRegionsFromReplication", input, options);
  }

  /** Replicates a secret into additional Regions. */
  replicateSecretToRegions(
    input: ReplicateSecretToRegionsRequest,
    options?: RequestOptions
  ): Promise<ReplicateSecretToRegionsResponse> {
    return this.invoke("ReplicateSecretToRegions", input, options);
  }

  /** Cancels the scheduled deletion of a secret. */
  restoreSecret(input: RestoreSecretRequest, options?: RequestOptions): Promise<RestoreSecretResponse> {
    return this.invoke("RestoreSecret", input, options);
  }

  /** Configures and starts the asynchronous rotation of a secret. */
  rotateSecret(input: RotateSecretRequest, options?: RequestOptions): Promise<RotateSecretResponse> {
    return this.invoke("RotateSecret", input, options);
  }

  /** Promotes a replica secret to a primary secret in its Region. */
  stopReplicationToReplica(
    input: StopReplicationToReplicaRequest,
    options?: RequestOptions
  ): Promise<StopReplicationToReplicaResponse> {
    return this.invoke("StopReplicationToReplica", input, options);
  }

  /** Attaches tags to a secret. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.invoke("TagResource", input, options);
  }

  /** Removes specific tags from a secret. */
  untagResource(input: UntagResourceRequest, options?: RequestOptions): Promise<UntagResourceResponse> {
    return this.invoke("UntagResource", input, options);
  }

  /** Modifies the details of a secret, including its value. */
  updateSecret(input: UpdateSecretRequest, options?: RequestOptions): Promise<UpdateSecretResponse> {
    return this.invoke("UpdateSecret", input, options);
  }

  /** Modifies the staging labels attached to a secret version. */
  updateSecretVersionStage(
    input: UpdateSecretVersionStageRequest,
    options?: RequestOptions
  ): Promise<UpdateSecretVersionStageResponse> {
    return this.invoke("UpdateSecretVersionStage", input, options);
  }

  /** Validates that a resource policy does not grant broad access. */
  validateResourcePolicy(
    input: ValidateResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<ValidateResourcePolicyResponse> {
    return this.invoke("ValidateResourcePolicy", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SecretsManagerClientConfig = {}): SecretsManagerClient {
  return new SecretsManagerClient(config);
}
