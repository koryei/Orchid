/**
 * Shared JSON, request-option and GKE Hub resource types.
 * Kept separate from the client so the transport stays small and focused.
 */

export interface JsonObject {
  [key: string]: unknown;
}

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = Record<string, QueryValue | QueryValue[]>;

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface GkeHubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  error?: GoogleRpcStatus;
  metadata?: JsonObject;
  response?: JsonObject;
}

export interface GoogleRpcStatus extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

export type Empty = JsonObject;
export type CancelOperationRequest = JsonObject;

export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

export interface Expr extends JsonObject {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

export interface Binding extends JsonObject {
  role?: string;
  members?: string[];
  condition?: Expr;
}

export interface AuditLogConfig extends JsonObject {
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  exemptedMembers?: string[];
}

export interface AuditConfig extends JsonObject {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

export interface Policy extends JsonObject {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

export interface LifecycleState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "CREATING" | "READY" | "DELETING" | "UPDATING";
}

export interface Role extends JsonObject {
  predefinedRole?: "UNKNOWN" | "ADMIN" | "EDIT" | "VIEW" | "ANTHOS_SUPPORT";
}

export interface RBACRoleBinding extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  state?: LifecycleState;
  role?: Role;
  user?: string;
  group?: string;
}

export interface Namespace extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  namespaceLabels?: Record<string, string>;
  scope?: string;
  state?: LifecycleState;
}

export interface Scope extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  namespaceLabels?: Record<string, string>;
  state?: LifecycleState;
}

export interface MembershipBinding extends JsonObject {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  scope?: string;
  state?: LifecycleState;
}

export interface Membership extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
  description?: string;
  endpoint?: JsonObject;
  authority?: JsonObject;
  monitoringConfig?: JsonObject;
  uniqueId?: string;
  externalId?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  state?: JsonObject;
}

export interface Feature extends JsonObject {
  name?: string;
  labels?: Record<string, string>;
  spec?: JsonObject;
  state?: JsonObject;
  membershipSpecs?: Record<string, JsonObject>;
  membershipStates?: Record<string, JsonObject>;
  scopeSpecs?: Record<string, JsonObject>;
  scopeStates?: Record<string, JsonObject>;
  fleetDefaultMemberConfig?: JsonObject;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  resourceState?: JsonObject;
}

export interface Fleet extends JsonObject {
  name?: string;
  displayName?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  labels?: Record<string, string>;
  uid?: string;
  state?: LifecycleState;
  defaultClusterConfig?: JsonObject;
}
