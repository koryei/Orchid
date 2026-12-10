/**
 * Zero-dependency TypeScript SDK for the AWS IAM Identity Center (SSO Admin)
 * API, version 2020-07-20.
 *
 * Every operation is a JSON `POST` to the service root whose `X-Amz-Target`
 * header selects the operation, exactly as described by
 * `specs/valid/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi.json`.
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`.
 */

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SsoAdminClient}. */
export interface SsoAdminClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SsoAdminApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsoAdminApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://sso.${DEFAULT_REGION}.amazonaws.com`;

const TARGET_PREFIX = "/#X-Amz-Target=SWBExternalService.";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Every operation id defined by the SSO Admin API. */
export const OPERATION_IDS = [
  "AttachCustomerManagedPolicyReferenceToPermissionSet",
  "AttachManagedPolicyToPermissionSet",
  "CreateAccountAssignment",
  "CreateInstanceAccessControlAttributeConfiguration",
  "CreatePermissionSet",
  "DeleteAccountAssignment",
  "DeleteInlinePolicyFromPermissionSet",
  "DeleteInstanceAccessControlAttributeConfiguration",
  "DeletePermissionSet",
  "DeletePermissionsBoundaryFromPermissionSet",
  "DescribeAccountAssignmentCreationStatus",
  "DescribeAccountAssignmentDeletionStatus",
  "DescribeInstanceAccessControlAttributeConfiguration",
  "DescribePermissionSet",
  "DescribePermissionSetProvisioningStatus",
  "DetachCustomerManagedPolicyReferenceFromPermissionSet",
  "DetachManagedPolicyFromPermissionSet",
  "GetInlinePolicyForPermissionSet",
  "GetPermissionsBoundaryForPermissionSet",
  "ListAccountAssignmentCreationStatus",
  "ListAccountAssignmentDeletionStatus",
  "ListAccountAssignments",
  "ListAccountsForProvisionedPermissionSet",
  "ListCustomerManagedPolicyReferencesInPermissionSet",
  "ListInstances",
  "ListManagedPoliciesInPermissionSet",
  "ListPermissionSetProvisioningStatus",
  "ListPermissionSets",
  "ListPermissionSetsProvisionedToAccount",
  "ListTagsForResource",
  "ProvisionPermissionSet",
  "PutInlinePolicyToPermissionSet",
  "PutPermissionsBoundaryToPermissionSet",
  "TagResource",
  "UntagResource",
  "UpdateInstanceAccessControlAttributeConfiguration",
  "UpdatePermissionSet",
] as const;

/** Union of the operation ids exposed by this SDK. */
export type OperationId = (typeof OPERATION_IDS)[number];

/**
 * Returns the OpenAPI path of an operation. The API multiplexes every
 * operation onto the service root and selects it with `X-Amz-Target`.
 */
export function endpointPath(operationId: OperationId): string {
  return `${TARGET_PREFIX}${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Scalar query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

/** Query parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment (`#a&b`). */
  readonly queryKeys: string[];
  /** Header name/value pairs encoded in the fragment (`#Header=value`). */
  readonly headers: Record<string, string>;
}

/**
 * Splits a path template such as `/#X-Amz-Target=SWBExternalService.ListInstances`
 * into its HTTP path, header pairs and query keys.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, queryKeys: [], headers: {} };
  }
  const headers: Record<string, string> = {};
  const queryKeys: string[] = [];
  for (const part of template.slice(hashAt + 1).split("&")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      headers[part.slice(0, eq)] = part.slice(eq + 1);
    } else if (part.length > 0) {
      queryKeys.push(part);
    }
  }
  return { path: template.slice(0, hashAt), queryKeys, headers };
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\t\\]/.test(raw) || /(^|[/\\])\.\.?([/\\]|$)/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/** ARN of an IAM Identity Center instance. */
export type InstanceArn = string;
/** ARN of a permission set. */
export type PermissionSetArn = string;
/** ARN of an AWS managed policy. */
export type ManagedPolicyArn = string;
/** ARN of a taggable resource. */
export type TaggableResourceArn = string;
/** Identifier of an AWS account (12 digits). */
export type TargetId = string;
/** Identifier of an AWS account (12 digits). */
export type AccountId = string;
/** Identifier of a principal inside IAM Identity Center. */
export type PrincipalId = string;
/** Opaque pagination token. */
export type Token = string;
/** Page size for List operations (1-100). */
export type MaxResults = number;
/** Identifier generated by the UUID workflow. */
export type UUId = string;
/** Name of a permission set. */
export type PermissionSetName = string;
/** Description of a permission set. */
export type PermissionSetDescription = string;
/** ISO-8601 duration string. */
export type Duration = string;
/** Relay state used during federation. */
export type RelayState = string;
/** Inline IAM policy document. */
export type PermissionSetPolicyDocument = string;
/** Timestamp in ISO-8601 date-time form. */
export type DateValue = string;
/** Human readable failure reason. */
export type Reason = string;
/** Empty JSON object returned by delete and update operations. */
export type EmptyResponse = Record<string, never>;

/** Entity type of an assignment principal. */
export type PrincipalType = "USER" | "GROUP";
/** Entity type of an assignment target. */
export type TargetType = "AWS_ACCOUNT";
/** Target type accepted by ProvisionPermissionSet. */
export type ProvisionTargetType = "AWS_ACCOUNT" | "ALL_PROVISIONED_ACCOUNTS";
/** Status of an asynchronous operation. */
export type StatusValues = "IN_PROGRESS" | "FAILED" | "SUCCEEDED";
/** Provisioning status filter. */
export type ProvisioningStatus =
  | "LATEST_PERMISSION_SET_PROVISIONED"
  | "LATEST_PERMISSION_SET_NOT_PROVISIONED";
/** Status of an ABAC attribute configuration. */
export type InstanceAccessControlAttributeConfigurationStatus =
  | "ENABLED"
  | "CREATION_IN_PROGRESS"
  | "CREATION_FAILED";

/** Specifies the name and path of a customer managed policy. */
export interface CustomerManagedPolicyReference {
  Name: string;
  Path?: string;
}

/** Configuration of a permissions boundary. */
export interface PermissionsBoundary {
  CustomerManagedPolicyReference?: CustomerManagedPolicyReference;
  ManagedPolicyArn?: ManagedPolicyArn;
}

/** A key/value tag attached to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

export type TagList = Tag[];
export type TagKeyList = string[];

/** One attribute mapped from the identity source into IAM Identity Center. */
export interface AccessControlAttributeValue {
  Source: string[];
}

/** An ABAC attribute and the identity source values mapped to it. */
export interface AccessControlAttribute {
  Key: string;
  Value: AccessControlAttributeValue;
}

export type AccessControlAttributeList = AccessControlAttribute[];

/** ABAC configuration of an instance. */
export interface InstanceAccessControlAttributeConfiguration {
  AccessControlAttributes: AccessControlAttributeList;
}

/** Metadata about an IAM Identity Center instance. */
export interface InstanceMetadata {
  InstanceArn?: InstanceArn;
  IdentityStoreId?: string;
}

export type InstanceList = InstanceMetadata[];

/** An AWS managed policy attached to a permission set. */
export interface AttachedManagedPolicy {
  Name?: string;
  Arn?: ManagedPolicyArn;
}

export type AttachedManagedPolicyList = AttachedManagedPolicy[];

/** A permission set and its metadata. */
export interface PermissionSet {
  Name?: PermissionSetName;
  PermissionSetArn?: PermissionSetArn;
  Description?: PermissionSetDescription;
  CreatedDate?: DateValue;
  SessionDuration?: Duration;
  RelayState?: RelayState;
}

/** An assignment granting a principal access to an account. */
export interface AccountAssignment {
  AccountId?: AccountId;
  PermissionSetArn?: PermissionSetArn;
  PrincipalType?: PrincipalType;
  PrincipalId?: PrincipalId;
}

export type AccountAssignmentList = AccountAssignment[];
export type AccountList = AccountId[];
export type PermissionSetList = PermissionSetArn[];
export type CustomerManagedPolicyReferenceList = CustomerManagedPolicyReference[];

/** Status of an account assignment creation or deletion operation. */
export interface AccountAssignmentOperationStatus {
  Status?: StatusValues;
  RequestId?: UUId;
  FailureReason?: Reason;
  TargetId?: TargetId;
  TargetType?: TargetType;
  PermissionSetArn?: PermissionSetArn;
  PrincipalType?: PrincipalType;
  PrincipalId?: PrincipalId;
  CreatedDate?: DateValue;
}

/** Summary of an account assignment operation status. */
export interface AccountAssignmentOperationStatusMetadata {
  Status?: StatusValues;
  RequestId?: UUId;
  CreatedDate?: DateValue;
}

export type AccountAssignmentOperationStatusList = AccountAssignmentOperationStatusMetadata[];

/** Status of a permission set provisioning operation. */
export interface PermissionSetProvisioningStatus {
  Status?: StatusValues;
  RequestId?: UUId;
  AccountId?: AccountId;
  PermissionSetArn?: PermissionSetArn;
  FailureReason?: Reason;
  CreatedDate?: DateValue;
}

/** Summary of a permission set provisioning status. */
export interface PermissionSetProvisioningStatusMetadata {
  Status?: StatusValues;
  RequestId?: UUId;
  CreatedDate?: DateValue;
}

export type PermissionSetProvisioningStatusList = PermissionSetProvisioningStatusMetadata[];

/** Filter applied to operation status listings. */
export interface OperationStatusFilter {
  Status?: StatusValues;
}

// ---------------------------------------------------------------------------
// Request and response payloads, one pair per OpenAPI operation.
// ---------------------------------------------------------------------------

export interface AttachCustomerManagedPolicyReferenceToPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  CustomerManagedPolicyReference: CustomerManagedPolicyReference;
}
export type AttachCustomerManagedPolicyReferenceToPermissionSetResponse = EmptyResponse;

export interface AttachManagedPolicyToPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  ManagedPolicyArn: ManagedPolicyArn;
}
export type AttachManagedPolicyToPermissionSetResponse = EmptyResponse;

export interface CreateAccountAssignmentRequest {
  InstanceArn: InstanceArn;
  TargetId: TargetId;
  TargetType: TargetType;
  PermissionSetArn: PermissionSetArn;
  PrincipalType: PrincipalType;
  PrincipalId: PrincipalId;
}
export interface CreateAccountAssignmentResponse {
  AccountAssignmentCreationStatus?: AccountAssignmentOperationStatus;
}

export interface CreateInstanceAccessControlAttributeConfigurationRequest {
  InstanceArn: InstanceArn;
  InstanceAccessControlAttributeConfiguration: InstanceAccessControlAttributeConfiguration;
}
export type CreateInstanceAccessControlAttributeConfigurationResponse = EmptyResponse;

export interface CreatePermissionSetRequest {
  Name: PermissionSetName;
  Description?: PermissionSetDescription;
  InstanceArn: InstanceArn;
  SessionDuration?: Duration;
  RelayState?: RelayState;
  Tags?: TagList;
}
export interface CreatePermissionSetResponse {
  PermissionSet?: PermissionSet;
}

export interface DeleteAccountAssignmentRequest {
  InstanceArn: InstanceArn;
  TargetId: TargetId;
  TargetType: TargetType;
  PermissionSetArn: PermissionSetArn;
  PrincipalType: PrincipalType;
  PrincipalId: PrincipalId;
}
export interface DeleteAccountAssignmentResponse {
  AccountAssignmentDeletionStatus?: AccountAssignmentOperationStatus;
}

export interface DeleteInlinePolicyFromPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
}
export type DeleteInlinePolicyFromPermissionSetResponse = EmptyResponse;

export interface DeleteInstanceAccessControlAttributeConfigurationRequest {
  InstanceArn: InstanceArn;
}
export type DeleteInstanceAccessControlAttributeConfigurationResponse = EmptyResponse;

export interface DeletePermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
}
export type DeletePermissionSetResponse = EmptyResponse;

export interface DeletePermissionsBoundaryFromPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
}
export type DeletePermissionsBoundaryFromPermissionSetResponse = EmptyResponse;

export interface DescribeAccountAssignmentCreationStatusRequest {
  InstanceArn: InstanceArn;
  AccountAssignmentCreationRequestId: UUId;
}
export interface DescribeAccountAssignmentCreationStatusResponse {
  AccountAssignmentCreationStatus?: AccountAssignmentOperationStatus;
}

export interface DescribeAccountAssignmentDeletionStatusRequest {
  InstanceArn: InstanceArn;
  AccountAssignmentDeletionRequestId: UUId;
}
export interface DescribeAccountAssignmentDeletionStatusResponse {
  AccountAssignmentDeletionStatus?: AccountAssignmentOperationStatus;
}

export interface DescribeInstanceAccessControlAttributeConfigurationRequest {
  InstanceArn: InstanceArn;
}
export interface DescribeInstanceAccessControlAttributeConfigurationResponse {
  Status?: InstanceAccessControlAttributeConfigurationStatus;
  StatusReason?: string;
  InstanceAccessControlAttributeConfiguration?: InstanceAccessControlAttributeConfiguration;
}

export interface DescribePermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
}
export interface DescribePermissionSetResponse {
  PermissionSet?: PermissionSet;
}

export interface DescribePermissionSetProvisioningStatusRequest {
  InstanceArn: InstanceArn;
  ProvisionPermissionSetRequestId: UUId;
}
export interface DescribePermissionSetProvisioningStatusResponse {
  PermissionSetProvisioningStatus?: PermissionSetProvisioningStatus;
}

export interface DetachCustomerManagedPolicyReferenceFromPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  CustomerManagedPolicyReference: CustomerManagedPolicyReference;
}
export type DetachCustomerManagedPolicyReferenceFromPermissionSetResponse = EmptyResponse;

export interface DetachManagedPolicyFromPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  ManagedPolicyArn: ManagedPolicyArn;
}
export type DetachManagedPolicyFromPermissionSetResponse = EmptyResponse;

export interface GetInlinePolicyForPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
}
export interface GetInlinePolicyForPermissionSetResponse {
  InlinePolicy?: PermissionSetPolicyDocument;
}

export interface GetPermissionsBoundaryForPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
}
export interface GetPermissionsBoundaryForPermissionSetResponse {
  PermissionsBoundary?: PermissionsBoundary;
}

export interface ListAccountAssignmentCreationStatusRequest {
  InstanceArn: InstanceArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
  Filter?: OperationStatusFilter;
}
export interface ListAccountAssignmentCreationStatusResponse {
  AccountAssignmentsCreationStatus?: AccountAssignmentOperationStatusList;
  NextToken?: Token;
}

export interface ListAccountAssignmentDeletionStatusRequest {
  InstanceArn: InstanceArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
  Filter?: OperationStatusFilter;
}
export interface ListAccountAssignmentDeletionStatusResponse {
  AccountAssignmentsDeletionStatus?: AccountAssignmentOperationStatusList;
  NextToken?: Token;
}

export interface ListAccountAssignmentsRequest {
  InstanceArn: InstanceArn;
  AccountId: AccountId;
  PermissionSetArn: PermissionSetArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
}
export interface ListAccountAssignmentsResponse {
  AccountAssignments?: AccountAssignmentList;
  NextToken?: Token;
}

export interface ListAccountsForProvisionedPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  ProvisioningStatus?: ProvisioningStatus;
  MaxResults?: MaxResults;
  NextToken?: Token;
}
export interface ListAccountsForProvisionedPermissionSetResponse {
  AccountIds?: AccountList;
  NextToken?: Token;
}

export interface ListCustomerManagedPolicyReferencesInPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
}
export interface ListCustomerManagedPolicyReferencesInPermissionSetResponse {
  CustomerManagedPolicyReferences?: CustomerManagedPolicyReferenceList;
  NextToken?: Token;
}

export interface ListInstancesRequest {
  MaxResults?: MaxResults;
  NextToken?: Token;
}
export interface ListInstancesResponse {
  Instances?: InstanceList;
  NextToken?: Token;
}

export interface ListManagedPoliciesInPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
}
export interface ListManagedPoliciesInPermissionSetResponse {
  AttachedManagedPolicies?: AttachedManagedPolicyList;
  NextToken?: Token;
}

export interface ListPermissionSetProvisioningStatusRequest {
  InstanceArn: InstanceArn;
  MaxResults?: MaxResults;
  NextToken?: Token;
  Filter?: OperationStatusFilter;
}
export interface ListPermissionSetProvisioningStatusResponse {
  PermissionSetsProvisioningStatus?: PermissionSetProvisioningStatusList;
  NextToken?: Token;
}

export interface ListPermissionSetsRequest {
  InstanceArn: InstanceArn;
  NextToken?: Token;
  MaxResults?: MaxResults;
}
export interface ListPermissionSetsResponse {
  PermissionSets?: PermissionSetList;
  NextToken?: Token;
}

export interface ListPermissionSetsProvisionedToAccountRequest {
  InstanceArn: InstanceArn;
  AccountId: AccountId;
  ProvisioningStatus?: ProvisioningStatus;
  MaxResults?: MaxResults;
  NextToken?: Token;
}
export interface ListPermissionSetsProvisionedToAccountResponse {
  NextToken?: Token;
  PermissionSets?: PermissionSetList;
}

export interface ListTagsForResourceRequest {
  InstanceArn: InstanceArn;
  ResourceArn: TaggableResourceArn;
  NextToken?: Token;
}
export interface ListTagsForResourceResponse {
  Tags?: TagList;
  NextToken?: Token;
}

export interface ProvisionPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  TargetId?: TargetId;
  TargetType: ProvisionTargetType;
}
export interface ProvisionPermissionSetResponse {
  PermissionSetProvisioningStatus?: PermissionSetProvisioningStatus;
}

export interface PutInlinePolicyToPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  InlinePolicy: PermissionSetPolicyDocument;
}
export type PutInlinePolicyToPermissionSetResponse = EmptyResponse;

export interface PutPermissionsBoundaryToPermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  PermissionsBoundary: PermissionsBoundary;
}
export type PutPermissionsBoundaryToPermissionSetResponse = EmptyResponse;

export interface TagResourceRequest {
  InstanceArn: InstanceArn;
  ResourceArn: TaggableResourceArn;
  Tags: TagList;
}
export type TagResourceResponse = EmptyResponse;

export interface UntagResourceRequest {
  InstanceArn: InstanceArn;
  ResourceArn: TaggableResourceArn;
  TagKeys: TagKeyList;
}
export type UntagResourceResponse = EmptyResponse;

export interface UpdateInstanceAccessControlAttributeConfigurationRequest {
  InstanceArn: InstanceArn;
  InstanceAccessControlAttributeConfiguration: InstanceAccessControlAttributeConfiguration;
}
export type UpdateInstanceAccessControlAttributeConfigurationResponse = EmptyResponse;

export interface UpdatePermissionSetRequest {
  InstanceArn: InstanceArn;
  PermissionSetArn: PermissionSetArn;
  Description?: PermissionSetDescription;
  SessionDuration?: Duration;
  RelayState?: RelayState;
}
export type UpdatePermissionSetResponse = EmptyResponse;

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
 * Client for the AWS IAM Identity Center (SSO Admin) API.
 *
 * Transport concerns (origin locking, timeouts, abort signals and retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper around {@link SsoAdminClient.call}.
 */
export class SsoAdminClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsoAdminClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://sso.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async call<T>(
    operationId: OperationId,
    body: unknown,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(endpointPath(operationId));
    const url = this.buildUrl(parts.path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(parts.headers)) {
          headers.set(key, value);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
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
        throw new SsoAdminApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SsoAdminApiError) {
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

  /** Attaches the specified customer managed policy to a permission set. */
  attachCustomerManagedPolicyReferenceToPermissionSet(
    input: AttachCustomerManagedPolicyReferenceToPermissionSetRequest,
    options?: RequestOptions
  ): Promise<AttachCustomerManagedPolicyReferenceToPermissionSetResponse> {
    return this.call("AttachCustomerManagedPolicyReferenceToPermissionSet", input, {}, options);
  }

  /** Attaches an AWS managed policy ARN to a permission set. */
  attachManagedPolicyToPermissionSet(
    input: AttachManagedPolicyToPermissionSetRequest,
    options?: RequestOptions
  ): Promise<AttachManagedPolicyToPermissionSetResponse> {
    return this.call("AttachManagedPolicyToPermissionSet", input, {}, options);
  }

  /** Assigns access to a principal for an AWS account using a permission set. */
  createAccountAssignment(
    input: CreateAccountAssignmentRequest,
    options?: RequestOptions
  ): Promise<CreateAccountAssignmentResponse> {
    return this.call("CreateAccountAssignment", input, {}, options);
  }

  /** Enables ABAC for the specified instance and configures its attributes. */
  createInstanceAccessControlAttributeConfiguration(
    input: CreateInstanceAccessControlAttributeConfigurationRequest,
    options?: RequestOptions
  ): Promise<CreateInstanceAccessControlAttributeConfigurationResponse> {
    return this.call("CreateInstanceAccessControlAttributeConfiguration", input, {}, options);
  }

  /** Creates a permission set within a specified instance. */
  createPermissionSet(
    input: CreatePermissionSetRequest,
    options?: RequestOptions
  ): Promise<CreatePermissionSetResponse> {
    return this.call("CreatePermissionSet", input, {}, options);
  }

  /** Deletes a principal's access from an AWS account. */
  deleteAccountAssignment(
    input: DeleteAccountAssignmentRequest,
    options?: RequestOptions
  ): Promise<DeleteAccountAssignmentResponse> {
    return this.call("DeleteAccountAssignment", input, {}, options);
  }

  /** Deletes the inline policy from a permission set. */
  deleteInlinePolicyFromPermissionSet(
    input: DeleteInlinePolicyFromPermissionSetRequest,
    options?: RequestOptions
  ): Promise<DeleteInlinePolicyFromPermissionSetResponse> {
    return this.call("DeleteInlinePolicyFromPermissionSet", input, {}, options);
  }

  /** Disables ABAC for the specified instance and deletes its mappings. */
  deleteInstanceAccessControlAttributeConfiguration(
    input: DeleteInstanceAccessControlAttributeConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteInstanceAccessControlAttributeConfigurationResponse> {
    return this.call("DeleteInstanceAccessControlAttributeConfiguration", input, {}, options);
  }

  /** Deletes the specified permission set. */
  deletePermissionSet(
    input: DeletePermissionSetRequest,
    options?: RequestOptions
  ): Promise<DeletePermissionSetResponse> {
    return this.call("DeletePermissionSet", input, {}, options);
  }

  /** Deletes the permissions boundary from a permission set. */
  deletePermissionsBoundaryFromPermissionSet(
    input: DeletePermissionsBoundaryFromPermissionSetRequest,
    options?: RequestOptions
  ): Promise<DeletePermissionsBoundaryFromPermissionSetResponse> {
    return this.call("DeletePermissionsBoundaryFromPermissionSet", input, {}, options);
  }

  /** Describes the status of an assignment creation request. */
  describeAccountAssignmentCreationStatus(
    input: DescribeAccountAssignmentCreationStatusRequest,
    options?: RequestOptions
  ): Promise<DescribeAccountAssignmentCreationStatusResponse> {
    return this.call("DescribeAccountAssignmentCreationStatus", input, {}, options);
  }

  /** Describes the status of an assignment deletion request. */
  describeAccountAssignmentDeletionStatus(
    input: DescribeAccountAssignmentDeletionStatusRequest,
    options?: RequestOptions
  ): Promise<DescribeAccountAssignmentDeletionStatusResponse> {
    return this.call("DescribeAccountAssignmentDeletionStatus", input, {}, options);
  }

  /** Returns the ABAC attributes configured on the specified instance. */
  describeInstanceAccessControlAttributeConfiguration(
    input: DescribeInstanceAccessControlAttributeConfigurationRequest,
    options?: RequestOptions
  ): Promise<DescribeInstanceAccessControlAttributeConfigurationResponse> {
    return this.call("DescribeInstanceAccessControlAttributeConfiguration", input, {}, options);
  }

  /** Gets the details of a permission set. */
  describePermissionSet(
    input: DescribePermissionSetRequest,
    options?: RequestOptions
  ): Promise<DescribePermissionSetResponse> {
    return this.call("DescribePermissionSet", input, {}, options);
  }

  /** Describes the status of a permission set provisioning request. */
  describePermissionSetProvisioningStatus(
    input: DescribePermissionSetProvisioningStatusRequest,
    options?: RequestOptions
  ): Promise<DescribePermissionSetProvisioningStatusResponse> {
    return this.call("DescribePermissionSetProvisioningStatus", input, {}, options);
  }

  /** Detaches a customer managed policy from a permission set. */
  detachCustomerManagedPolicyReferenceFromPermissionSet(
    input: DetachCustomerManagedPolicyReferenceFromPermissionSetRequest,
    options?: RequestOptions
  ): Promise<DetachCustomerManagedPolicyReferenceFromPermissionSetResponse> {
    return this.call("DetachCustomerManagedPolicyReferenceFromPermissionSet", input, {}, options);
  }

  /** Detaches an AWS managed policy ARN from a permission set. */
  detachManagedPolicyFromPermissionSet(
    input: DetachManagedPolicyFromPermissionSetRequest,
    options?: RequestOptions
  ): Promise<DetachManagedPolicyFromPermissionSetResponse> {
    return this.call("DetachManagedPolicyFromPermissionSet", input, {}, options);
  }

  /** Obtains the inline policy assigned to a permission set. */
  getInlinePolicyForPermissionSet(
    input: GetInlinePolicyForPermissionSetRequest,
    options?: RequestOptions
  ): Promise<GetInlinePolicyForPermissionSetResponse> {
    return this.call("GetInlinePolicyForPermissionSet", input, {}, options);
  }

  /** Obtains the permissions boundary for a permission set. */
  getPermissionsBoundaryForPermissionSet(
    input: GetPermissionsBoundaryForPermissionSetRequest,
    options?: RequestOptions
  ): Promise<GetPermissionsBoundaryForPermissionSetResponse> {
    return this.call("GetPermissionsBoundaryForPermissionSet", input, {}, options);
  }

  /** Lists account assignment creation requests for an instance. */
  listAccountAssignmentCreationStatus(
    input: ListAccountAssignmentCreationStatusRequest,
    options?: RequestOptions
  ): Promise<ListAccountAssignmentCreationStatusResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListAccountAssignmentCreationStatus", body, { MaxResults, NextToken }, options);
  }

  /** Lists account assignment deletion requests for an instance. */
  listAccountAssignmentDeletionStatus(
    input: ListAccountAssignmentDeletionStatusRequest,
    options?: RequestOptions
  ): Promise<ListAccountAssignmentDeletionStatusResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListAccountAssignmentDeletionStatus", body, { MaxResults, NextToken }, options);
  }

  /** Lists the assignee of an AWS account with a permission set. */
  listAccountAssignments(
    input: ListAccountAssignmentsRequest,
    options?: RequestOptions
  ): Promise<ListAccountAssignmentsResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListAccountAssignments", body, { MaxResults, NextToken }, options);
  }

  /** Lists all accounts where a permission set is provisioned. */
  listAccountsForProvisionedPermissionSet(
    input: ListAccountsForProvisionedPermissionSetRequest,
    options?: RequestOptions
  ): Promise<ListAccountsForProvisionedPermissionSetResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListAccountsForProvisionedPermissionSet", body, { MaxResults, NextToken }, options);
  }

  /** Lists all customer managed policies attached to a permission set. */
  listCustomerManagedPolicyReferencesInPermissionSet(
    input: ListCustomerManagedPolicyReferencesInPermissionSetRequest,
    options?: RequestOptions
  ): Promise<ListCustomerManagedPolicyReferencesInPermissionSetResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call(
      "ListCustomerManagedPolicyReferencesInPermissionSet",
      body,
      { MaxResults, NextToken },
      options
    );
  }

  /** Lists the instances the caller has access to. */
  listInstances(
    input: ListInstancesRequest = {},
    options?: RequestOptions
  ): Promise<ListInstancesResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListInstances", body, { MaxResults, NextToken }, options);
  }

  /** Lists the AWS managed policies attached to a permission set. */
  listManagedPoliciesInPermissionSet(
    input: ListManagedPoliciesInPermissionSetRequest,
    options?: RequestOptions
  ): Promise<ListManagedPoliciesInPermissionSetResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListManagedPoliciesInPermissionSet", body, { MaxResults, NextToken }, options);
  }

  /** Lists permission set provisioning requests for an instance. */
  listPermissionSetProvisioningStatus(
    input: ListPermissionSetProvisioningStatusRequest,
    options?: RequestOptions
  ): Promise<ListPermissionSetProvisioningStatusResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListPermissionSetProvisioningStatus", body, { MaxResults, NextToken }, options);
  }

  /** Lists the permission sets in an instance. */
  listPermissionSets(
    input: ListPermissionSetsRequest,
    options?: RequestOptions
  ): Promise<ListPermissionSetsResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call("ListPermissionSets", body, { MaxResults, NextToken }, options);
  }

  /** Lists the permission sets provisioned to an AWS account. */
  listPermissionSetsProvisionedToAccount(
    input: ListPermissionSetsProvisionedToAccountRequest,
    options?: RequestOptions
  ): Promise<ListPermissionSetsProvisionedToAccountResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call(
      "ListPermissionSetsProvisionedToAccount",
      body,
      { MaxResults, NextToken },
      options
    );
  }

  /** Lists the tags attached to a resource. */
  listTagsForResource(
    input: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    const { NextToken, ...body } = input;
    return this.call("ListTagsForResource", body, { NextToken }, options);
  }

  /** Provisions a permission set to the specified target. */
  provisionPermissionSet(
    input: ProvisionPermissionSetRequest,
    options?: RequestOptions
  ): Promise<ProvisionPermissionSetResponse> {
    return this.call("ProvisionPermissionSet", input, {}, options);
  }

  /** Attaches an inline policy to a permission set. */
  putInlinePolicyToPermissionSet(
    input: PutInlinePolicyToPermissionSetRequest,
    options?: RequestOptions
  ): Promise<PutInlinePolicyToPermissionSetResponse> {
    return this.call("PutInlinePolicyToPermissionSet", input, {}, options);
  }

  /** Attaches a policy to a permission set as a permissions boundary. */
  putPermissionsBoundaryToPermissionSet(
    input: PutPermissionsBoundaryToPermissionSetRequest,
    options?: RequestOptions
  ): Promise<PutPermissionsBoundaryToPermissionSetResponse> {
    return this.call("PutPermissionsBoundaryToPermissionSet", input, {}, options);
  }

  /** Associates a set of tags with a resource. */
  tagResource(input: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.call("TagResource", input, {}, options);
  }

  /** Disassociates a set of tags from a resource. */
  untagResource(
    input: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.call("UntagResource", input, {}, options);
  }

  /** Updates the ABAC attributes of an instance. */
  updateInstanceAccessControlAttributeConfiguration(
    input: UpdateInstanceAccessControlAttributeConfigurationRequest,
    options?: RequestOptions
  ): Promise<UpdateInstanceAccessControlAttributeConfigurationResponse> {
    return this.call("UpdateInstanceAccessControlAttributeConfiguration", input, {}, options);
  }

  /** Updates an existing permission set. */
  updatePermissionSet(
    input: UpdatePermissionSetRequest,
    options?: RequestOptions
  ): Promise<UpdatePermissionSetResponse> {
    return this.call("UpdatePermissionSet", input, {}, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsoAdminClientConfig = {}): SsoAdminClient {
  return new SsoAdminClient(config);
}
