/**
 * Hand-written TypeScript types for the Google Cloud Binary Authorization API
 * (v1), mirroring the schemas of
 * `specs/valid/apisguru-apis-googleapis.com-binaryauthorization-v1-openapi.json`.
 *
 * Types only: nothing here survives compilation, so the SDK stays zero-cost.
 */

/** A JSON value, used for free-form maps such as Kubernetes resource blobs. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** A free-form JSON/YAML-derived object as sent over the wire. */
export type ArbitraryObject = Record<string, unknown>;

/** A generic empty message returned by delete-style operations. */
export interface Empty {
  [key: string]: never;
}

/** An admission rule applied by a Binary Authorization policy. */
export interface AdmissionRule {
  enforcementMode?: "ENFORCEMENT_MODE_UNSPECIFIED" | "ENFORCED_BLOCK_AND_AUDIT_LOG" | "DRYRUN_AUDIT_LOG_ONLY";
  evaluationMode?: "EVALUATION_MODE_UNSPECIFIED" | "ALWAYS_ALLOW" | "REQUIRE_ATTESTATION" | "ALWAYS_DENY";
  requireAttestationsBy?: string[];
}

/** An admission allowlist pattern that exempts images from admission rules. */
export interface AdmissionWhitelistPattern {
  namePattern?: string;
}

/** Result of evaluating an image name allowlist. */
export interface AllowlistResult {
  matchedPattern?: string;
}

/** A public key in PKIX SubjectPublicKeyInfo form. */
export interface PkixPublicKey {
  keyId?: string;
  publicKeyPem?: string;
  signatureAlgorithm?: string;
}

/** A set of PKIX public keys used to authenticate attestation signatures. */
export interface PkixPublicKeySet {
  pkixPublicKeys?: PkixPublicKey[];
}

/** An attestation authenticator, typically a set of public keys. */
export interface AttestationAuthenticator {
  displayName?: string;
  pkixPublicKeySet?: PkixPublicKeySet;
}

/** A JWT-encoded self-contained attestation. */
export interface Jwt {
  compactJwt?: string;
}

/** A signature over an attestation payload. */
export interface Signature {
  publicKeyId?: string;
  signature?: string;
}

/** A single attestation occurrence attached to an artifact. */
export interface AttestationOccurrence {
  jwts?: Jwt[];
  serializedPayload?: string;
  signatures?: Signature[];
}

/** An attestor public key used to verify attestations. */
export interface AttestorPublicKey {
  asciiArmoredPgpPublicKey?: string;
  comment?: string;
  id?: string;
  pkixPublicKey?: PkixPublicKey;
}

/** A user owned Grafeas note reference plus its verification keys. */
export interface UserOwnedGrafeasNote {
  delegationServiceAccountEmail?: string;
  noteReference?: string;
  publicKeys?: AttestorPublicKey[];
}

/** An attestor that attests to container image artifacts. */
export interface Attestor {
  description?: string;
  etag?: string;
  name?: string;
  updateTime?: string;
  userOwnedGrafeasNote?: UserOwnedGrafeasNote;
}

/** A textual CEL expression attached to an IAM binding. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates principals with a role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** An IAM policy document. */
export interface IamPolicy {
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request body for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: IamPolicy;
}

/** Request body for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response body for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request body for `validateAttestationOccurrence`. */
export interface ValidateAttestationOccurrenceRequest {
  attestation?: AttestationOccurrence;
  occurrenceNote?: string;
  occurrenceResourceUri?: string;
}

/** Response body for `validateAttestationOccurrence`. */
export interface ValidateAttestationOccurrenceResponse {
  denialReason?: string;
  result?: "RESULT_UNSPECIFIED" | "VERIFIED" | "ATTESTATION_NOT_VERIFIABLE";
}

/** Response body for `listAttestors`. */
export interface ListAttestorsResponse {
  attestors?: Attestor[];
  nextPageToken?: string;
}

/** Response body for `listPlatformPolicies`. */
export interface ListPlatformPoliciesResponse {
  nextPageToken?: string;
  platformPolicies?: PlatformPolicy[];
}

/** A policy for container image binary authorization. */
export interface Policy {
  admissionWhitelistPatterns?: AdmissionWhitelistPattern[];
  clusterAdmissionRules?: Record<string, AdmissionRule>;
  defaultAdmissionRule?: AdmissionRule;
  description?: string;
  etag?: string;
  globalPolicyEvaluationMode?: "GLOBAL_POLICY_EVALUATION_MODE_UNSPECIFIED" | "ENABLE" | "DISABLE";
  istioServiceIdentityAdmissionRules?: Record<string, AdmissionRule>;
  kubernetesNamespaceAdmissionRules?: Record<string, AdmissionRule>;
  kubernetesServiceAccountAdmissionRules?: Record<string, AdmissionRule>;
  name?: string;
  updateTime?: string;
}

/** Images exempted from checks by name pattern. */
export interface ImageAllowlist {
  allowPattern?: string[];
}

/** A scope specifier for `CheckSet` objects. */
export interface Scope {
  kubernetesNamespace?: string;
  kubernetesServiceAccount?: string;
}

/** Result of a single check evaluation. */
export interface EvaluationResult {
  verdict?: "CHECK_VERDICT_UNSPECIFIED" | "CONFORMANT" | "NON_CONFORMANT" | "ERROR";
}

/** Result of evaluating one check. */
export interface CheckResult {
  allowlistResult?: AllowlistResult;
  displayName?: string;
  evaluationResult?: EvaluationResult;
  explanation?: string;
  index?: string;
  type?: string;
}

/** Result of evaluating one or more checks. */
export interface CheckResults {
  results?: CheckResult[];
}

/** Result of evaluating one check set. */
export interface CheckSetResult {
  allowlistResult?: AllowlistResult;
  checkResults?: CheckResults;
  displayName?: string;
  explanation?: string;
  index?: string;
  scope?: Scope;
}

/** Result of evaluating one image. */
export interface ImageResult {
  allowlistResult?: AllowlistResult;
  checkSetResult?: CheckSetResult;
  explanation?: string;
  imageUri?: string;
  verdict?: "IMAGE_VERDICT_UNSPECIFIED" | "CONFORMANT" | "NON_CONFORMANT" | "ERROR";
}

/** Result of evaluating the whole GKE policy for one Pod. */
export interface PodResult {
  imageResults?: ImageResult[];
  kubernetesNamespace?: string;
  kubernetesServiceAccount?: string;
  podName?: string;
  verdict?: "POD_VERDICT_UNSPECIFIED" | "CONFORMANT" | "NON_CONFORMANT" | "ERROR";
}

/** A GKE platform policy. */
export interface GkePolicy {
  checkSets?: CheckSet[];
  imageAllowlist?: ImageAllowlist;
}

/** A conjunction of policy checks scoped to a namespace or service account. */
export interface CheckSet {
  checks?: Check[];
  displayName?: string;
  imageAllowlist?: ImageAllowlist;
  scope?: Scope;
}

/** A single check performed against a Pod. */
export interface Check {
  alwaysDeny?: boolean;
  displayName?: string;
  imageAllowlist?: ImageAllowlist;
  imageFreshnessCheck?: ImageFreshnessCheck;
  sigstoreSignatureCheck?: SigstoreSignatureCheck;
  simpleSigningAttestationCheck?: SimpleSigningAttestationCheck;
  slsaCheck?: SlsaCheck;
  trustedDirectoryCheck?: TrustedDirectoryCheck;
  vulnerabilityCheck?: VulnerabilityCheck;
}

/** Requires that an image is no older than a configured expiration. */
export interface ImageFreshnessCheck {
  maxUploadAgeDays?: number;
}

/** Requires an image to be signed by Sigstore with a trusted key. */
export interface SigstoreSignatureCheck {
  sigstoreAuthorities?: SigstoreAuthority[];
}

/** A Sigstore authority used to verify signatures. */
export interface SigstoreAuthority {
  displayName?: string;
  publicKeySet?: SigstorePublicKeySet;
}

/** A Sigstore public key. */
export interface SigstorePublicKey {
  publicKeyPem?: string;
}

/** A bundle of Sigstore public keys. */
export interface SigstorePublicKeySet {
  publicKeys?: SigstorePublicKey[];
}

/** Requires a signed SimpleSigning DSSE attestation. */
export interface SimpleSigningAttestationCheck {
  attestationAuthenticators?: AttestationAuthenticator[];
  containerAnalysisAttestationProjects?: string[];
}

/** Requires a SLSA provenance attestation. */
export interface SlsaCheck {
  rules?: VerificationRule[];
}

/** Specifies where to fetch provenance attestations. */
export interface AttestationSource {
  containerAnalysisAttestationProjects?: string[];
}

/** A verification rule for SLSA attestations. */
export interface VerificationRule {
  attestationSource?: AttestationSource;
  configBasedBuildRequired?: boolean;
  trustedBuilder?: "BUILDER_UNSPECIFIED" | "GOOGLE_CLOUD_BUILD";
  trustedSourceRepoPatterns?: string[];
}

/** Rejects images that do not come from trusted directories. */
export interface TrustedDirectoryCheck {
  trustedDirPatterns?: string[];
}

/** Rejects images that violate vulnerability rules. */
export interface VulnerabilityCheck {
  allowedCves?: string[];
  blockedCves?: string[];
  containerAnalysisVulnerabilityProjects?: string[];
  maximumFixableSeverity?: MaximumAllowedSeverity;
  maximumUnfixableSeverity?: MaximumAllowedSeverity;
}

/** Maximum allowed vulnerability severity. */
export type MaximumAllowedSeverity =
  | "MAXIMUM_ALLOWED_SEVERITY_UNSPECIFIED"
  | "BLOCK_ALL"
  | "MINIMAL"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL"
  | "ALLOW_ALL";

/** A Binary Authorization platform policy. */
export interface PlatformPolicy {
  description?: string;
  gkePolicy?: GkePolicy;
  name?: string;
  updateTime?: string;
}

/** Request body for `evaluateGkePolicy`. */
export interface EvaluateGkePolicyRequest {
  resource?: ArbitraryObject;
}

/** Response body for `evaluateGkePolicy`. */
export interface EvaluateGkePolicyResponse {
  results?: PodResult[];
  verdict?: "VERDICT_UNSPECIFIED" | "CONFORMANT" | "NON_CONFORMANT" | "ERROR";
}
