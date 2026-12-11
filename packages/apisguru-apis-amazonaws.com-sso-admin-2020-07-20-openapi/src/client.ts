/**
 * Zero-dependency TypeScript SDK for the AWS IAM Identity Center (SSO Admin)
 * API, version 2020-07-20.
 *
 * Every operation is a JSON `POST` to the service root whose `X-Amz-Target`
 * header selects the operation, exactly as described by
 * `specs/valid/apisguru-apis-amazonaws.com-sso-admin-2020-07-20-openapi.json`.
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`.
 *
 * Hardening: outgoing URLs are pinned to the configured origin, path
 * parameters refuse traversal and control characters, header bags refuse CRLF
 * injection and origin-override names, payloads refuse prototype-pollution
 * keys plus oversized or deeply nested values, and error messages are scrubbed
 * of credential material. Concurrent 401/403 responses share a single
 * in-flight auth refresh so a token is never refreshed twice at once.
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
  refreshAuth?: () => Promise<Record<string, string>>;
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

const TRAVERSAL = /(^|[/\\])\.\.?([/\\]|$)/;
const CONTROL_CHARS = /[\r\n\t\\\0]/;
const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/** Keys that would pollute object prototypes when merged into a target. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Header names a caller may never override: they select the peer or framing. */
const FORBIDDEN_HEADERS = new Set([
  "host",
  "origin",
  "referer",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-for",
  "x-real-ip",
  "x-host",
  "x-original-url",
  "x-rewrite-url",
  "content-length",
  "transfer-encoding",
]);

/** Maximum nesting depth accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 20;
/** Maximum number of nodes accepted in a request payload. */
export const MAX_PAYLOAD_NODES = 20_000;
/** Maximum serialized size in bytes accepted in a request payload. */
export const MAX_PAYLOAD_BYTES = 1_048_576;

/** Returns true for keys that can be used for prototype pollution. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key.toLowerCase());
}

/**
 * Rejects keys that would pollute `Object.prototype` when merged.
 *
 * @throws Error for `__proto__`, `constructor` and `prototype` keys.
 */
export function assertSafeKey(key: string): void {
  if (isForbiddenKey(key)) {
    throw new Error(`Refusing unsafe key: ${key}`);
  }
}

function hasTraversal(raw: string): boolean {
  if (TRAVERSAL.test(raw)) {
    return true;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return true;
  }
  return decoded !== raw && (TRAVERSAL.test(decoded) || CONTROL_CHARS.test(decoded));
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads (including percent-encoded ones).
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (CONTROL_CHARS.test(raw) || hasTraversal(raw)) {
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
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or credentialed paths that would escape the base origin.
 *
 * @throws Error when the path is not a plain same-origin path.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(FOREIGN_ORIGIN);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  let decoded: string;
  try {
    decoded = decodeURIComponent(relative);
  } catch {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (
    relative.startsWith("//") ||
    decoded.startsWith("//") ||
    relative.includes("\\") ||
    decoded.includes("\\") ||
    relative.includes("://") ||
    /[\r\n\0]/.test(relative)
  ) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (
    url.origin !== base.origin ||
    url.protocol !== base.protocol ||
    url.host !== base.host ||
    url.username !== "" ||
    url.password !== ""
  ) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 *
 * @throws Error for prototype-polluting keys or CRLF-bearing values.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (/[\r\n\0]/.test(key)) {
      throw new Error(`Unsafe query parameter name: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const items = Array.isArray(value) ? value : [value];
    for (const item of items) {
      const text = String(item);
      if (/[\r\n\0]/.test(text)) {
        throw new Error(`Unsafe query parameter value for ${key}`);
      }
      search.append(key, text);
    }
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

/**
 * Validates one header pair before it reaches `Headers`.
 *
 * @throws Error for CRLF/NUL injection, invalid names or origin-override names.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Unsafe header name: ${name}`);
  }
  if (/[\r\n\0]/.test(name) || /[\r\n\0]/.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override protected header: ${name}`);
  }
}

/** Validates a whole header bag. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, String(value));
  }
}

const SECRET_KEY =
  "(?:session[_-]?token|access[_-]?token|refresh[_-]?token|id[_-]?token|security[_-]?token|secret[_-]?access[_-]?key|client[_-]?secret|api[_-]?key|authorization|password|token)";

const SECRET_TEXT_PATTERNS: readonly RegExp[] = [
  new RegExp(`("?${SECRET_KEY}"?\\s*[:=]\\s*)("[^"]*"|[^\\s"',;}]+)`, "gi"),
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\b(?:AKIA|ASIA|ABIA|ACCA)[A-Z0-9]{12,}\b/g,
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g,
];

/**
 * Removes credential material from free text so it can never reach a log or
 * an error message. Known secrets are redacted literally first, then any
 * key/value, bearer, access-key or JWT shaped fragment is redacted.
 */
export function scrubSecret(text: string, literals: readonly string[] = []): string {
  let out = text;
  for (const literal of literals) {
    if (literal.length >= 6) {
      out = out.split(literal).join("[REDACTED]");
    }
  }
  for (const pattern of SECRET_TEXT_PATTERNS) {
    out = out.replace(pattern, (match: string, prefix: unknown) =>
      typeof prefix === "string" && match.startsWith(prefix) ? `${prefix}[REDACTED]` : "[REDACTED]"
    );
  }
  return out;
}

function sanitizeInner(value: unknown, literals: readonly string[], depth: number): unknown {
  if (depth > 12) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return scrubSecret(value, literals);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInner(item, literals, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[scrubSecret(key, literals)] = sanitizeInner(item, literals, depth + 1);
    }
    return out;
  }
  return value;
}

/** Deep-copies `value`, redacting secrets and dropping polluting keys. */
export function sanitizeValue(value: unknown, literals: readonly string[] = []): unknown {
  return sanitizeInner(value, literals, 0);
}

/**
 * Validates a payload before serialization: no polluting keys, bounded depth
 * and a bounded node count, so a hostile body cannot exhaust the stack.
 *
 * @throws Error when the payload is unsafe or too large.
 */
export function assertSafePayload(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: MAX_PAYLOAD_NODES }
): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds the maximum nesting depth");
  }
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("Payload exceeds the maximum node budget");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1, budget);
    }
    return;
  }
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    assertSafePayload(item, depth + 1, budget);
  }
}

/** Serializes a payload after validating it, enforcing the byte ceiling. */
export function serializePayload(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  assertSafePayload(value);
  const text = JSON.stringify(value);
  if (text === undefined) {
    return undefined;
  }
  if (new TextEncoder().encode(text).length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload exceeds the maximum serialized size");
  }
  return text;
}

/** In-flight state that collapses concurrent auth refreshes into one. */
export interface AuthRefreshState {
  current: Promise<Record<string, string>> | null;
}

/**
 * Starts (or joins) the single in-flight auth refresh. Concurrent callers get
 * the same promise, so a rotating token is never refreshed twice at once.
 */
export function startAuthRefresh(
  state: AuthRefreshState,
  refresh: () => Promise<Record<string, string>>
): Promise<Record<string, string>> {
  if (state.current === null) {
    state.current = refresh().finally(() => {
      state.current = null;
    });
  }
  return state.current;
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

/** Request/response pair for every operation, keyed by operation id. */
export interface OperationTypes {
  AttachCustomerManagedPolicyReferenceToPermissionSet: [
    AttachCustomerManagedPolicyReferenceToPermissionSetRequest,
    AttachCustomerManagedPolicyReferenceToPermissionSetResponse,
  ];
  AttachManagedPolicyToPermissionSet: [
    AttachManagedPolicyToPermissionSetRequest,
    AttachManagedPolicyToPermissionSetResponse,
  ];
  CreateAccountAssignment: [CreateAccountAssignmentRequest, CreateAccountAssignmentResponse];
  CreateInstanceAccessControlAttributeConfiguration: [
    CreateInstanceAccessControlAttributeConfigurationRequest,
    CreateInstanceAccessControlAttributeConfigurationResponse,
  ];
  CreatePermissionSet: [CreatePermissionSetRequest, CreatePermissionSetResponse];
  DeleteAccountAssignment: [DeleteAccountAssignmentRequest, DeleteAccountAssignmentResponse];
  DeleteInlinePolicyFromPermissionSet: [
    DeleteInlinePolicyFromPermissionSetRequest,
    DeleteInlinePolicyFromPermissionSetResponse,
  ];
  DeleteInstanceAccessControlAttributeConfiguration: [
    DeleteInstanceAccessControlAttributeConfigurationRequest,
    DeleteInstanceAccessControlAttributeConfigurationResponse,
  ];
  DeletePermissionSet: [DeletePermissionSetRequest, DeletePermissionSetResponse];
  DeletePermissionsBoundaryFromPermissionSet: [
    DeletePermissionsBoundaryFromPermissionSetRequest,
    DeletePermissionsBoundaryFromPermissionSetResponse,
  ];
  DescribeAccountAssignmentCreationStatus: [
    DescribeAccountAssignmentCreationStatusRequest,
    DescribeAccountAssignmentCreationStatusResponse,
  ];
  DescribeAccountAssignmentDeletionStatus: [
    DescribeAccountAssignmentDeletionStatusRequest,
    DescribeAccountAssignmentDeletionStatusResponse,
  ];
  DescribeInstanceAccessControlAttributeConfiguration: [
    DescribeInstanceAccessControlAttributeConfigurationRequest,
    DescribeInstanceAccessControlAttributeConfigurationResponse,
  ];
  DescribePermissionSet: [DescribePermissionSetRequest, DescribePermissionSetResponse];
  DescribePermissionSetProvisioningStatus: [
    DescribePermissionSetProvisioningStatusRequest,
    DescribePermissionSetProvisioningStatusResponse,
  ];
  DetachCustomerManagedPolicyReferenceFromPermissionSet: [
    DetachCustomerManagedPolicyReferenceFromPermissionSetRequest,
    DetachCustomerManagedPolicyReferenceFromPermissionSetResponse,
  ];
  DetachManagedPolicyFromPermissionSet: [
    DetachManagedPolicyFromPermissionSetRequest,
    DetachManagedPolicyFromPermissionSetResponse,
  ];
  GetInlinePolicyForPermissionSet: [
    GetInlinePolicyForPermissionSetRequest,
    GetInlinePolicyForPermissionSetResponse,
  ];
  GetPermissionsBoundaryForPermissionSet: [
    GetPermissionsBoundaryForPermissionSetRequest,
    GetPermissionsBoundaryForPermissionSetResponse,
  ];
  ListAccountAssignmentCreationStatus: [
    ListAccountAssignmentCreationStatusRequest,
    ListAccountAssignmentCreationStatusResponse,
  ];
  ListAccountAssignmentDeletionStatus: [
    ListAccountAssignmentDeletionStatusRequest,
    ListAccountAssignmentDeletionStatusResponse,
  ];
  ListAccountAssignments: [ListAccountAssignmentsRequest, ListAccountAssignmentsResponse];
  ListAccountsForProvisionedPermissionSet: [
    ListAccountsForProvisionedPermissionSetRequest,
    ListAccountsForProvisionedPermissionSetResponse,
  ];
  ListCustomerManagedPolicyReferencesInPermissionSet: [
    ListCustomerManagedPolicyReferencesInPermissionSetRequest,
    ListCustomerManagedPolicyReferencesInPermissionSetResponse,
  ];
  ListInstances: [ListInstancesRequest, ListInstancesResponse];
  ListManagedPoliciesInPermissionSet: [
    ListManagedPoliciesInPermissionSetRequest,
    ListManagedPoliciesInPermissionSetResponse,
  ];
  ListPermissionSetProvisioningStatus: [
    ListPermissionSetProvisioningStatusRequest,
    ListPermissionSetProvisioningStatusResponse,
  ];
  ListPermissionSets: [ListPermissionSetsRequest, ListPermissionSetsResponse];
  ListPermissionSetsProvisionedToAccount: [
    ListPermissionSetsProvisionedToAccountRequest,
    ListPermissionSetsProvisionedToAccountResponse,
  ];
  ListTagsForResource: [ListTagsForResourceRequest, ListTagsForResourceResponse];
  ProvisionPermissionSet: [ProvisionPermissionSetRequest, ProvisionPermissionSetResponse];
  PutInlinePolicyToPermissionSet: [
    PutInlinePolicyToPermissionSetRequest,
    PutInlinePolicyToPermissionSetResponse,
  ];
  PutPermissionsBoundaryToPermissionSet: [
    PutPermissionsBoundaryToPermissionSetRequest,
    PutPermissionsBoundaryToPermissionSetResponse,
  ];
  TagResource: [TagResourceRequest, TagResourceResponse];
  UntagResource: [UntagResourceRequest, UntagResourceResponse];
  UpdateInstanceAccessControlAttributeConfiguration: [
    UpdateInstanceAccessControlAttributeConfigurationRequest,
    UpdateInstanceAccessControlAttributeConfigurationResponse,
  ];
  UpdatePermissionSet: [UpdatePermissionSetRequest, UpdatePermissionSetResponse];
}

/** Argument tuple of one generated SDK method. */
type MethodArgs<Id extends OperationId> = Id extends "ListInstances"
  ? [input?: ListInstancesRequest, options?: RequestOptions]
  : [input: OperationTypes[Id][0], options?: RequestOptions];

/** Typed method surface of {@link SsoAdminClient}, one method per operation. */
export type SsoAdminMethods = {
  [Id in OperationId as Uncapitalize<Id>]: (
    ...args: MethodArgs<Id>
  ) => Promise<OperationTypes[Id][1]>;
};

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

/** Method name generated for an operation id (`ListInstances` -> `listInstances`). */
function methodName(operationId: OperationId): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

// The typed method surface is declared by the merged interface below; the
// implementations are installed once per operation in the constructor.
export interface SsoAdminClient extends SsoAdminMethods {}

/**
 * Client for the AWS IAM Identity Center (SSO Admin) API.
 *
 * Transport concerns (origin locking, header sanitising, payload validation,
 * timeouts, abort signals, single-flight auth refresh and retry with backoff)
 * live in one place; every endpoint method is a thin typed wrapper installed
 * from {@link OPERATION_IDS}.
 */
export class SsoAdminClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly refreshAuth: (() => Promise<Record<string, string>>) | undefined;
  private readonly authState: AuthRefreshState = { current: null };
  private readonly secrets: string[];
  private authHeaders: Record<string, string> = {};

  constructor(config: SsoAdminClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const baseUrl = config.baseUrl ?? `https://sso.${region}.amazonaws.com`;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    const configured: Record<string, string> = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(configured);
    this.defaultHeaders = configured;
    this.secrets = Object.entries(configured)
      .filter(([name]) => /token|key|secret|authorization|password/i.test(name))
      .map(([, value]) => value)
      .filter((value) => value.length >= 6);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.refreshAuth = config.refreshAuth;
    for (const operationId of OPERATION_IDS) {
      Object.defineProperty(this, methodName(operationId), {
        value: (input: JsonObject = {}, options?: RequestOptions): Promise<unknown> =>
          this.invoke(operationId, input, options),
      });
    }
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Returns the base URL this client is pinned to. */
  getBaseUrl(): string {
    return this.baseUrl;
  }

  private invoke(
    operationId: OperationId,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<unknown> {
    const { MaxResults, NextToken, ...body } = input;
    return this.call(
      operationId,
      body,
      { MaxResults: MaxResults as QueryValue, NextToken: NextToken as QueryValue },
      options
    );
  }

  private buildHeaders(parts: TemplateParts, hasPayload: boolean, options: RequestOptions): Headers {
    const merged: Record<string, string> = {
      ...this.defaultHeaders,
      ...this.authHeaders,
      ...parts.headers,
      ...(options.headers ?? {}),
    };
    assertSafeHeaders(merged);
    const headers = new Headers();
    for (const [name, value] of Object.entries(merged)) {
      headers.set(name, value);
    }
    if (hasPayload) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async refreshOnce(): Promise<void> {
    if (this.refreshAuth === undefined) {
      return;
    }
    this.authHeaders = await startAuthRefresh(this.authState, this.refreshAuth);
  }

  private async call(
    operationId: OperationId,
    body: unknown,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const parts = splitTemplate(endpointPath(operationId));
    const url = this.buildUrl(parts.path, query);
    const payload = serializePayload(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers: this.buildHeaders(parts, payload !== undefined, options),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if ((response.status === 401 || response.status === 403) && this.refreshAuth !== undefined) {
          await this.refreshOnce();
          throw new Error(scrubSecret(`Auth refresh after HTTP ${response.status}`, this.secrets));
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsoAdminApiError(
          scrubSecret(`HTTP ${response.status} for ${operationId}`, this.secrets),
          response.status,
          sanitizeValue(parsed, this.secrets)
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
}

/** Creates a client with the given configuration. */
export function createClient(config: SsoAdminClientConfig = {}): SsoAdminClient {
  return new SsoAdminClient(config);
}
