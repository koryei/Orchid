/**
 * TypeScript types mirroring the BigQuery Data Policy API v1 schemas.
 *
 * These descriptions are derived verbatim from
 * `specs/valid/apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi.json`
 * and are erased at compile time, so they add nothing to the runtime bundle.
 */

/** A predefined data-masking expression supported by BigQuery. */
export type PredefinedExpression =
  | "PREDEFINED_EXPRESSION_UNSPECIFIED"
  | "SHA256"
  | "ALWAYS_NULL"
  | "DEFAULT_MASKING_VALUE"
  | "LAST_FOUR_CHARACTERS"
  | "FIRST_FOUR_CHARACTERS"
  | "EMAIL_MASK"
  | "DATE_YEAR_MASK";

/** The data masking policy that is used to specify data masking rule. */
export interface DataMaskingPolicy {
  /** A predefined masking expression. */
  predefinedExpression?: PredefinedExpression;
  /** Name of the BigQuery routine holding the custom masking routine. */
  routine?: string;
}

/** Type of data policy. */
export type DataPolicyType =
  | "DATA_POLICY_TYPE_UNSPECIFIED"
  | "COLUMN_LEVEL_SECURITY_POLICY"
  | "DATA_MASKING_POLICY";

/** Represents the label-policy binding. */
export interface DataPolicy {
  /** The data masking policy that specifies the data masking rule to use. */
  dataMaskingPolicy?: DataMaskingPolicy;
  /** User-assigned (human readable) ID of the data policy, unique within a project. */
  dataPolicyId?: string;
  /** Type of data policy. */
  dataPolicyType?: DataPolicyType;
  /** Output only. Resource name of this data policy. */
  name?: string;
  /** Policy tag resource name. */
  policyTag?: string;
}

/** A generic empty message. */
export type Empty = Record<string, never>;

/** Represents a textual expression in the Common Expression Language syntax. */
export interface Expr {
  /** Optional. Description of the expression. */
  description?: string;
  /** Textual representation of an expression in CEL syntax. */
  expression?: string;
  /** Optional. String indicating the location of the expression for error reporting. */
  location?: string;
  /** Optional. Title for the expression. */
  title?: string;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  /** Specifies the identities that do not cause logging for this type of permission. */
  exemptedMembers?: string[];
  /** The log type that this config enables. */
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  /** The configuration for logging of each type of permission. */
  auditLogConfigs?: AuditLogConfig[];
  /** Specifies a service that will be enabled for audit logging. */
  service?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  /** The condition that is associated with this binding. */
  condition?: Expr;
  /** Specifies the principals requesting access for a Google Cloud resource. */
  members?: string[];
  /** Role that is assigned to the list of members, or principals. */
  role?: string;
}

/** An Identity and Access Management (IAM) policy. */
export interface Policy {
  /** Specifies cloud audit logging configuration for this policy. */
  auditConfigs?: AuditConfig[];
  /** Associates a list of members, or principals, with a role. */
  bindings?: Binding[];
  /** `etag` used for optimistic concurrency control. */
  etag?: string;
  /** Specifies the format of the policy. */
  version?: number;
}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  /** Optional. The maximum policy version that will be used to format the policy. */
  requestedPolicyVersion?: number;
}

/** Request message for `GetIamPolicy` method. */
export interface GetIamPolicyRequest {
  /** OPTIONAL: A `GetPolicyOptions` object for specifying options to `GetIamPolicy`. */
  options?: GetPolicyOptions;
}

/** Response message for the ListDataPolicies method. */
export interface ListDataPoliciesResponse {
  /** Data policies that belong to the requested project. */
  dataPolicies?: DataPolicy[];
  /** Token used to retrieve the next page of results. */
  nextPageToken?: string;
}

/** Request message for the RenameDataPolicy method. */
export interface RenameDataPolicyRequest {
  /** Required. The new data policy id. */
  newDataPolicyId: string;
}

/** Request message for `SetIamPolicy` method. */
export interface SetIamPolicyRequest {
  /** REQUIRED: The complete policy to be applied to the `resource`. */
  policy?: Policy;
  /** OPTIONAL: A FieldMask specifying which fields of the policy to modify. */
  updateMask?: string;
}

/** Request message for `TestIamPermissions` method. */
export interface TestIamPermissionsRequest {
  /** The set of permissions to check for the `resource`. */
  permissions?: string[];
}

/** Response message for `TestIamPermissions` method. */
export interface TestIamPermissionsResponse {
  /** A subset of `TestPermissionsRequest.permissions` that the caller is allowed. */
  permissions?: string[];
}
