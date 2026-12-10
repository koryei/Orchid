/**
 * Structural types mirroring the `components.schemas` of the Google Cloud
 * Service Broker v1 OpenAPI document. Every field is optional because the
 * upstream API returns partial representations.
 */

/** Represents an expression text (Common Expression Language). */
export interface GoogleTypeExpr {
  /** Longer descriptive text for the expression. */
  description?: string | null;
  /** Textual representation of the expression in CEL syntax. */
  expression?: string | null;
  /** Location of the expression for error reporting. */
  location?: string | null;
  /** Short human readable title of the expression. */
  title?: string | null;
}

/** Associates `members` with a `role`. */
export interface GoogleIamV1Binding {
  /** Condition that must evaluate to true for the binding to apply. */
  condition?: GoogleTypeExpr | null;
  /** Identities requesting access for a Cloud Platform resource. */
  members?: string[] | null;
  /** Role assigned to `members`, for example `roles/viewer`. */
  role?: string | null;
}

/** An Identity and Access Management policy for a Cloud resource. */
export interface GoogleIamV1Policy {
  /** Associates a list of `members` to a `role`. */
  bindings?: GoogleIamV1Binding[] | null;
  /** Optimistic concurrency token for read-modify-write cycles. */
  etag?: string | null;
  /** Format version of the policy (0, 1 or 3). */
  version?: number | null;
}

/** Request message for the `setIamPolicy` method. */
export interface GoogleIamV1SetIamPolicyRequest {
  /** Complete policy to be applied to the resource. */
  policy?: GoogleIamV1Policy | null;
}

/** Request message for the `testIamPermissions` method. */
export interface GoogleIamV1TestIamPermissionsRequest {
  /** Set of permissions to check for the resource. */
  permissions?: string[] | null;
}

/** Response message for the `testIamPermissions` method. */
export interface GoogleIamV1TestIamPermissionsResponse {
  /** Subset of the requested permissions that the caller is allowed. */
  permissions?: string[] | null;
}
