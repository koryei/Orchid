/**
 * TypeScript type surface for the Google Cloud KMS API v1.
 *
 * Every interface mirrors a schema of
 * `specs/valid/apisguru-apis-googleapis.com-cloudkms-v1-openapi.json`.
 * Types are erased at build time, so nothing here contributes to the runtime
 * bundle of `src/client.ts`.
 */

/** A JSON primitive. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object. */
export type JsonObject = { [key: string]: JsonValue };

// ---- enums ----------------------------------------------------------------

/** How cryptographic operations are performed for a key version. */
export type ProtectionLevel = "PROTECTION_LEVEL_UNSPECIFIED" | "SOFTWARE" | "HSM" | "EXTERNAL" | "EXTERNAL_VPC";

/** The immutable purpose of a {@link CryptoKey}. */
export type CryptoKeyPurpose =
  | "CRYPTO_KEY_PURPOSE_UNSPECIFIED"
  | "ENCRYPT_DECRYPT"
  | "ASYMMETRIC_SIGN"
  | "ASYMMETRIC_DECRYPT"
  | "RAW_ENCRYPT_DECRYPT"
  | "MAC";

/** Lifecycle state of a {@link CryptoKeyVersion}. */
export type CryptoKeyVersionState =
  | "CRYPTO_KEY_VERSION_STATE_UNSPECIFIED"
  | "PENDING_GENERATION"
  | "ENABLED"
  | "DISABLED"
  | "DESTROYED"
  | "DESTROY_SCHEDULED"
  | "PENDING_IMPORT"
  | "IMPORT_FAILED"
  | "GENERATION_FAILED"
  | "PENDING_EXTERNAL_DESTRUCTION"
  | "EXTERNAL_DESTRUCTION_FAILED";

/** Algorithm backing a {@link CryptoKeyVersion}. */
export type CryptoKeyVersionAlgorithm =
  | "CRYPTO_KEY_VERSION_ALGORITHM_UNSPECIFIED"
  | "GOOGLE_SYMMETRIC_ENCRYPTION"
  | "AES_128_GCM"
  | "AES_256_GCM"
  | "AES_128_CBC"
  | "AES_256_CBC"
  | "AES_128_CTR"
  | "AES_256_CTR"
  | "RSA_SIGN_PSS_2048_SHA256"
  | "RSA_SIGN_PSS_3072_SHA256"
  | "RSA_SIGN_PSS_4096_SHA256"
  | "RSA_SIGN_PSS_4096_SHA512"
  | "RSA_SIGN_PKCS1_2048_SHA256"
  | "RSA_SIGN_PKCS1_3072_SHA256"
  | "RSA_SIGN_PKCS1_4096_SHA256"
  | "RSA_SIGN_PKCS1_4096_SHA512"
  | "RSA_SIGN_RAW_PKCS1_2048"
  | "RSA_SIGN_RAW_PKCS1_3072"
  | "RSA_SIGN_RAW_PKCS1_4096"
  | "RSA_DECRYPT_OAEP_2048_SHA256"
  | "RSA_DECRYPT_OAEP_3072_SHA256"
  | "RSA_DECRYPT_OAEP_4096_SHA256"
  | "RSA_DECRYPT_OAEP_4096_SHA512"
  | "RSA_DECRYPT_OAEP_2048_SHA1"
  | "RSA_DECRYPT_OAEP_3072_SHA1"
  | "RSA_DECRYPT_OAEP_4096_SHA1"
  | "EC_SIGN_P256_SHA256"
  | "EC_SIGN_P384_SHA384"
  | "EC_SIGN_SECP256K1_SHA256"
  | "HMAC_SHA256"
  | "HMAC_SHA1"
  | "HMAC_SHA384"
  | "HMAC_SHA512"
  | "HMAC_SHA224"
  | "EXTERNAL_SYMMETRIC_ENCRYPTION";

/** Wrapping method of an {@link ImportJob}. */
export type ImportMethod =
  | "IMPORT_METHOD_UNSPECIFIED"
  | "RSA_OAEP_3072_SHA1_AES_256"
  | "RSA_OAEP_4096_SHA1_AES_256"
  | "RSA_OAEP_3072_SHA256_AES_256"
  | "RSA_OAEP_4096_SHA256_AES_256"
  | "RSA_OAEP_3072_SHA256"
  | "RSA_OAEP_4096_SHA256";

/** State of an {@link ImportJob}. */
export type ImportJobState = "IMPORT_JOB_STATE_UNSPECIFIED" | "PENDING_GENERATION" | "ACTIVE" | "EXPIRED";

/** Who may perform control-plane operations on an external key manager. */
export type KeyManagementMode = "KEY_MANAGEMENT_MODE_UNSPECIFIED" | "MANUAL" | "CLOUD_KMS";

/** Format of an HSM attestation. */
export type AttestationFormat = "ATTESTATION_FORMAT_UNSPECIFIED" | "CAVIUM_V1_COMPRESSED" | "CAVIUM_V2_COMPRESSED";

/** Audit log permission class. */
export type LogType = "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";

/** View selector for {@link CryptoKeyVersion} listings. */
export type CryptoKeyVersionView = "CRYPTO_KEY_VERSION_VIEW_UNSPECIFIED" | "FULL";

// ---- discovery parameters -------------------------------------------------

/**
 * Query parameters shared by every Cloud KMS method (the `google.api`
 * discovery parameters).
 */
export interface CommonQueryParams {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
}

// ---- resources ------------------------------------------------------------

/** A toplevel logical grouping of crypto keys. */
export interface KeyRing {
  /** Output only. Creation time, RFC 3339. */
  createTime?: string;
  /** Output only. `projects/{p}/locations/{l}/keyRings/{r}`. */
  name?: string;
}

/** Template applied to every newly created {@link CryptoKeyVersion}. */
export interface CryptoKeyVersionTemplate {
  /** Algorithm used when creating a version from this template. */
  algorithm?: CryptoKeyVersionAlgorithm;
  /** Protection level of the created versions. */
  protectionLevel?: ProtectionLevel;
}

/** A single cryptographic key and its key material. */
export interface CryptoKeyVersion {
  /** Output only. Algorithm this version supports. */
  algorithm?: CryptoKeyVersionAlgorithm;
  /** Output only. HSM attestation statement. */
  attestation?: KeyOperationAttestation;
  /** Output only. Creation time, RFC 3339. */
  createTime?: string;
  /** Output only. Time the key material was destroyed. */
  destroyEventTime?: string;
  /** Output only. Time the key material is scheduled for destruction. */
  destroyTime?: string;
  /** Output only. Root cause of the most recent external destruction failure. */
  externalDestructionFailureReason?: string;
  /** Options specific to the EXTERNAL and EXTERNAL_VPC protection levels. */
  externalProtectionLevelOptions?: ExternalProtectionLevelOptions;
  /** Output only. Time the key material was generated. */
  generateTime?: string;
  /** Output only. Root cause of the most recent generation failure. */
  generationFailureReason?: string;
  /** Output only. Root cause of the most recent import failure. */
  importFailureReason?: string;
  /** Output only. ImportJob used for the most recent import. */
  importJob?: string;
  /** Output only. Time the key material was most recently imported. */
  importTime?: string;
  /** Output only. Fully qualified resource name. */
  name?: string;
  /** Output only. Protection level of this version. */
  protectionLevel?: ProtectionLevel;
  /** Output only. Whether this version is eligible for reimport. */
  reimportEligible?: boolean;
  /** The current state of this version. */
  state?: CryptoKeyVersionState;
}

/** A logical key made of zero or more {@link CryptoKeyVersion}s. */
export interface CryptoKey {
  /** Immutable. Backend environment holding the key material. */
  cryptoKeyBackend?: string;
  /** Output only. Creation time, RFC 3339. */
  createTime?: string;
  /** Immutable. Time versions stay DESTROY_SCHEDULED, as a duration string. */
  destroyScheduledDuration?: string;
  /** Immutable. Whether this key may contain imported versions only. */
  importOnly?: boolean;
  /** User defined labels. */
  labels?: Record<string, string>;
  /** Output only. Fully qualified resource name. */
  name?: string;
  /** Time of the next automatic rotation, RFC 3339. */
  nextRotationTime?: string;
  /** Output only. Copy of the primary version used by encrypt. */
  primary?: CryptoKeyVersion;
  /** Immutable. Purpose of this key. */
  purpose?: CryptoKeyPurpose;
  /** Automatic rotation period, as a duration string. */
  rotationPeriod?: string;
  /** Template describing new versions created for this key. */
  versionTemplate?: CryptoKeyVersionTemplate;
}

/** An import job wrapping pre-existing key material. */
export interface ImportJob {
  /** Output only. HSM attestation of the wrapping key. */
  attestation?: KeyOperationAttestation;
  /** Output only. Creation time, RFC 3339. */
  createTime?: string;
  /** Output only. Time this job expired. */
  expireEventTime?: string;
  /** Output only. Time this job is scheduled to expire. */
  expireTime?: string;
  /** Output only. Time the wrapping key material was generated. */
  generateTime?: string;
  /** Required. Immutable. Wrapping method used for incoming key material. */
  importMethod?: ImportMethod;
  /** Output only. Fully qualified resource name. */
  name?: string;
  /** Required. Immutable. Protection level of the imported material. */
  protectionLevel?: ProtectionLevel;
  /** Output only. Public wrapping key, returned while ACTIVE. */
  publicKey?: WrappingPublicKey;
  /** Output only. Current state of this job. */
  state?: ImportJobState;
}

/** A connection to an external key manager. */
export interface EkmConnection {
  /** Output only. Creation time, RFC 3339. */
  createTime?: string;
  /** Identifies the EKM crypto space this connection maps to. */
  cryptoSpacePath?: string;
  /** Etag of the currently stored connection. */
  etag?: string;
  /** Who may perform control plane operations on the EKM. */
  keyManagementMode?: KeyManagementMode;
  /** Output only. Fully qualified resource name. */
  name?: string;
  /** Replicas where the EKM can be reached. */
  serviceResolvers?: ServiceResolver[];
}

/** Singleton configuration for EXTERNAL_VPC keys in a location. */
export interface EkmConfig {
  /** Resource name of the default connection. */
  defaultEkmConnection?: string;
  /** Output only. Fully qualified resource name. */
  name?: string;
}

/** An EKM replica reachable within an {@link EkmConnection}. */
export interface ServiceResolver {
  /** Filter applied to the resolved endpoints. */
  endpointFilter?: string;
  /** Required. Hostname of the EKM replica. */
  hostname?: string;
  /** Required. Leaf server certificates used to authenticate HTTPS. */
  serverCertificates?: Certificate[];
  /** Required. Service Directory service resource name. */
  serviceDirectoryService?: string;
}

/** An X.509 certificate used to authenticate EKM replicas. */
export interface Certificate {
  /** Output only. Issuer distinguished name, RFC 2253. */
  issuer?: string;
  /** Output only. Not valid after this time. */
  notAfterTime?: string;
  /** Output only. Not valid before this time. */
  notBeforeTime?: string;
  /** Output only. True when the certificate was parsed successfully. */
  parsed?: boolean;
  /** Required. Raw certificate bytes, DER, base64 encoded. */
  rawDer?: string;
  /** Output only. Serial number as a hex string. */
  serialNumber?: string;
  /** Output only. SHA-256 fingerprint as a hex string. */
  sha256Fingerprint?: string;
  /** Output only. Subject distinguished name, RFC 2253. */
  subject?: string;
  /** Output only. Subject alternative DNS names. */
  subjectAlternativeDnsNames?: string[];
}

/** Certificate chains needed to verify an attestation. */
export interface CertificateChains {
  /** Cavium certificate chain, PEM encoded. */
  caviumCerts?: string[];
  /** Google card certificate chain, PEM encoded. */
  googleCardCerts?: string[];
  /** Google partition certificate chain, PEM encoded. */
  googlePartitionCerts?: string[];
}

/** HSM-generated attestation about a key operation. */
export interface KeyOperationAttestation {
  /** Output only. Chains needed to validate the attestation. */
  certChains?: CertificateChains;
  /** Output only. Attestation data, base64 encoded. */
  content?: string;
  /** Output only. Format of the attestation data. */
  format?: AttestationFormat;
}

/** Options specific to EXTERNAL and EXTERNAL_VPC key versions. */
export interface ExternalProtectionLevelOptions {
  /** Path to the external key material on the EKM. */
  ekmConnectionKeyPath?: string;
  /** URI of the external resource this version represents. */
  externalKeyUri?: string;
}

/** Public component of a wrapping key. */
export interface WrappingPublicKey {
  /** PEM encoded public key. */
  pem?: string;
}

/** Public key of a {@link CryptoKeyVersion}, from `getPublicKey`. */
export interface PublicKey {
  /** Algorithm associated with this key. */
  algorithm?: CryptoKeyVersionAlgorithm;
  /** Name of the key version this public key belongs to. */
  name?: string;
  /** PEM encoded public key. */
  pem?: string;
  /** CRC32C checksum of `pem`, as an int64 string. */
  pemCrc32c?: string;
  /** Protection level of the key version. */
  protectionLevel?: ProtectionLevel;
}

/** A Google Cloud location. */
export interface Location {
  /** Friendly name of the location. */
  displayName?: string;
  /** Cross-service attributes, e.g. `{"cloud.googleapis.com/region": "us-east1"}`. */
  labels?: Record<string, string>;
  /** Canonical id, e.g. `us-east1`. */
  locationId?: string;
  /** Service specific metadata. */
  metadata?: Record<string, JsonValue>;
  /** Resource name, e.g. `projects/p/locations/us-east1`. */
  name?: string;
}

/** Cloud KMS metadata for a {@link Location}. */
export interface LocationMetadata {
  /** Whether EXTERNAL protection level keys can be created here. */
  ekmAvailable?: boolean;
  /** Whether HSM protection level keys can be created here. */
  hsmAvailable?: boolean;
}

/** A cryptographic message digest. */
export interface Digest {
  /** SHA-256 digest, base64 encoded. */
  sha256?: string;
  /** SHA-384 digest, base64 encoded. */
  sha384?: string;
  /** SHA-512 digest, base64 encoded. */
  sha512?: string;
}

/** An IAM policy. */
export interface Policy {
  /** Cloud audit logging configuration. */
  auditConfigs?: AuditConfig[];
  /** Principals bound to roles. */
  bindings?: Binding[];
  /** Optimistic concurrency token, base64 encoded. */
  etag?: string;
  /** Format version of the policy: 0, 1 or 3. */
  version?: number;
}

/** Associates principals with a role. */
export interface Binding {
  /** Condition controlling when this binding applies. */
  condition?: Expr;
  /** Principals requesting access. */
  members?: string[];
  /** Role assigned to the principals. */
  role?: string;
}

/** A textual CEL expression. */
export interface Expr {
  /** Longer description of the expression. */
  description?: string;
  /** The expression itself, in Common Expression Language syntax. */
  expression?: string;
  /** Location of the expression for error reporting. */
  location?: string;
  /** Short title of the expression. */
  title?: string;
}

/** Audit configuration for a service. */
export interface AuditConfig {
  /** Logging configuration per permission type. */
  auditLogConfigs?: AuditLogConfig[];
  /** Service enabled for audit logging, or `allServices`. */
  service?: string;
}

/** Logging configuration for one permission type. */
export interface AuditLogConfig {
  /** Identities exempted from logging. */
  exemptedMembers?: string[];
  /** Permission type this config enables. */
  logType?: LogType;
}

// ---- request messages -----------------------------------------------------

/** Request for `generateRandomBytes`. */
export interface GenerateRandomBytesRequest {
  /** Number of random bytes, between 8 and 1024. */
  lengthBytes?: number;
  /** Protection level for the generated data. */
  protectionLevel?: ProtectionLevel;
}

/** Request for `asymmetricDecrypt`. */
export interface AsymmetricDecryptRequest {
  /** Required. Ciphertext encrypted with the version's public key, base64. */
  ciphertext?: string;
  /** Optional. CRC32C checksum of `ciphertext`, as an int64 string. */
  ciphertextCrc32c?: string;
}

/** Request for `asymmetricSign`. */
export interface AsymmetricSignRequest {
  /** Optional. Data to sign, base64 encoded. */
  data?: string;
  /** Optional. CRC32C checksum of `data`, as an int64 string. */
  dataCrc32c?: string;
  /** Optional. Digest of the data to sign. */
  digest?: Digest;
  /** Optional. CRC32C checksum of `digest`, as an int64 string. */
  digestCrc32c?: string;
}

/** Request for `decrypt`. */
export interface DecryptRequest {
  /** Optional. Additional authenticated data, base64 encoded. */
  additionalAuthenticatedData?: string;
  /** Optional. CRC32C checksum of the AAD, as an int64 string. */
  additionalAuthenticatedDataCrc32c?: string;
  /** Required. Ciphertext returned by `encrypt`, base64 encoded. */
  ciphertext?: string;
  /** Optional. CRC32C checksum of `ciphertext`, as an int64 string. */
  ciphertextCrc32c?: string;
}

/** Request for `encrypt`. */
export interface EncryptRequest {
  /** Optional. Additional authenticated data, base64 encoded. */
  additionalAuthenticatedData?: string;
  /** Optional. CRC32C checksum of the AAD, as an int64 string. */
  additionalAuthenticatedDataCrc32c?: string;
  /** Required. Data to encrypt, base64 encoded. */
  plaintext?: string;
  /** Optional. CRC32C checksum of `plaintext`, as an int64 string. */
  plaintextCrc32c?: string;
}

/** Request for `macSign`. */
export interface MacSignRequest {
  /** Required. Data to sign, base64 encoded. */
  data?: string;
  /** Optional. CRC32C checksum of `data`, as an int64 string. */
  dataCrc32c?: string;
}

/** Request for `macVerify`. */
export interface MacVerifyRequest {
  /** Required. Data previously signed, base64 encoded. */
  data?: string;
  /** Optional. CRC32C checksum of `data`, as an int64 string. */
  dataCrc32c?: string;
  /** Required. MAC tag to verify, base64 encoded. */
  mac?: string;
  /** Optional. CRC32C checksum of `mac`, as an int64 string. */
  macCrc32c?: string;
}

/** Request for `rawDecrypt`. */
export interface RawDecryptRequest {
  /** Optional. Additional authenticated data, base64 encoded. */
  additionalAuthenticatedData?: string;
  /** Optional. CRC32C checksum of the AAD, as an int64 string. */
  additionalAuthenticatedDataCrc32c?: string;
  /** Required. Ciphertext from `rawEncrypt`, base64 encoded. */
  ciphertext?: string;
  /** Optional. CRC32C checksum of `ciphertext`, as an int64 string. */
  ciphertextCrc32c?: string;
  /** Required. Initialization vector used during encryption, base64 encoded. */
  initializationVector?: string;
  /** Optional. CRC32C checksum of `initializationVector`, as an int64 string. */
  initializationVectorCrc32c?: string;
  /** Length of the authentication tag appended to the ciphertext. */
  tagLength?: number;
}

/** Request for `rawEncrypt`. */
export interface RawEncryptRequest {
  /** Optional. Additional authenticated data, base64 encoded. */
  additionalAuthenticatedData?: string;
  /** Optional. CRC32C checksum of the AAD, as an int64 string. */
  additionalAuthenticatedDataCrc32c?: string;
  /** Optional. Customer supplied initialization vector, base64 encoded. */
  initializationVector?: string;
  /** Optional. CRC32C checksum of `initializationVector`, as an int64 string. */
  initializationVectorCrc32c?: string;
  /** Required. Data to encrypt, base64 encoded. */
  plaintext?: string;
  /** Optional. CRC32C checksum of `plaintext`, as an int64 string. */
  plaintextCrc32c?: string;
}

/** Request for `importCryptoKeyVersion`. */
export interface ImportCryptoKeyVersionRequest {
  /** Required. Algorithm of the imported key. */
  algorithm?: CryptoKeyVersionAlgorithm;
  /** Optional. Existing version to import into. */
  cryptoKeyVersion?: string;
  /** Required. ImportJob that wrapped this key material. */
  importJob?: string;
  /** Optional. Legacy alias of `wrappedKey`, base64 encoded. */
  rsaAesWrappedKey?: string;
  /** Optional. Wrapped key material, base64 encoded. */
  wrappedKey?: string;
}

/** Request for `updatePrimaryVersion`. */
export interface UpdateCryptoKeyPrimaryVersionRequest {
  /** Required. Id of the child version to use as primary. */
  cryptoKeyVersionId?: string;
}

/** Request for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  /** Required. Complete policy to apply to the resource. */
  policy?: Policy;
  /** Optional. Field mask restricting which policy fields are modified. */
  updateMask?: string;
}

/** Request for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  /** Permissions to check for the resource. */
  permissions?: string[];
}

/** Request for `destroyCryptoKeyVersion`; carries no fields. */
export type DestroyCryptoKeyVersionRequest = Record<string, never>;

/** Request for `restoreCryptoKeyVersion`; carries no fields. */
export type RestoreCryptoKeyVersionRequest = Record<string, never>;

// ---- response messages ----------------------------------------------------

/** Response for `generateRandomBytes`. */
export interface GenerateRandomBytesResponse {
  /** Generated data, base64 encoded. */
  data?: string;
  /** CRC32C checksum of `data`, as an int64 string. */
  dataCrc32c?: string;
}

/** Response for `asymmetricDecrypt`. */
export interface AsymmetricDecryptResponse {
  /** Decrypted data, base64 encoded. */
  plaintext?: string;
  /** CRC32C checksum of `plaintext`, as an int64 string. */
  plaintextCrc32c?: string;
  /** Protection level of the version used for decryption. */
  protectionLevel?: ProtectionLevel;
  /** Whether the request checksum was verified. */
  verifiedCiphertextCrc32c?: boolean;
}

/** Response for `asymmetricSign`. */
export interface AsymmetricSignResponse {
  /** Resource name of the version used for signing. */
  name?: string;
  /** Protection level of the version used for signing. */
  protectionLevel?: ProtectionLevel;
  /** Created signature, base64 encoded. */
  signature?: string;
  /** CRC32C checksum of `signature`, as an int64 string. */
  signatureCrc32c?: string;
  /** Whether the data checksum was verified. */
  verifiedDataCrc32c?: boolean;
  /** Whether the digest checksum was verified. */
  verifiedDigestCrc32c?: boolean;
}

/** Response for `decrypt`. */
export interface DecryptResponse {
  /** Decrypted data, base64 encoded. */
  plaintext?: string;
  /** CRC32C checksum of `plaintext`, as an int64 string. */
  plaintextCrc32c?: string;
  /** Protection level of the version used for decryption. */
  protectionLevel?: ProtectionLevel;
  /** Whether the primary version performed the decryption. */
  usedPrimary?: boolean;
}

/** Response for `encrypt`. */
export interface EncryptResponse {
  /** Encrypted data, base64 encoded. */
  ciphertext?: string;
  /** CRC32C checksum of `ciphertext`, as an int64 string. */
  ciphertextCrc32c?: string;
  /** Resource name of the version used for encryption. */
  name?: string;
  /** Protection level of the version used for encryption. */
  protectionLevel?: ProtectionLevel;
  /** Whether the AAD checksum was verified. */
  verifiedAdditionalAuthenticatedDataCrc32c?: boolean;
  /** Whether the plaintext checksum was verified. */
  verifiedPlaintextCrc32c?: boolean;
}

/** Response for `macSign`. */
export interface MacSignResponse {
  /** Created MAC tag, base64 encoded. */
  mac?: string;
  /** CRC32C checksum of `mac`, as an int64 string. */
  macCrc32c?: string;
  /** Resource name of the version used for signing. */
  name?: string;
  /** Protection level of the version used for signing. */
  protectionLevel?: ProtectionLevel;
  /** Whether the data checksum was verified. */
  verifiedDataCrc32c?: boolean;
}

/** Response for `macVerify`. */
export interface MacVerifyResponse {
  /** Resource name of the version used for verification. */
  name?: string;
  /** Protection level of the version used for verification. */
  protectionLevel?: ProtectionLevel;
  /** Whether the MAC tag matched the data. */
  success?: boolean;
  /** Whether the data checksum was verified. */
  verifiedDataCrc32c?: boolean;
  /** Whether the MAC checksum was verified. */
  verifiedMacCrc32c?: boolean;
  /** Integrity field for `success`. */
  verifiedSuccessIntegrity?: boolean;
}

/** Response for `rawDecrypt`. */
export interface RawDecryptResponse {
  /** Decrypted data, base64 encoded. */
  plaintext?: string;
  /** CRC32C checksum of `plaintext`, as an int64 string. */
  plaintextCrc32c?: string;
  /** Protection level of the version used for decryption. */
  protectionLevel?: ProtectionLevel;
  /** Whether the AAD checksum was verified. */
  verifiedAdditionalAuthenticatedDataCrc32c?: boolean;
  /** Whether the ciphertext checksum was verified. */
  verifiedCiphertextCrc32c?: boolean;
  /** Whether the initialization vector checksum was verified. */
  verifiedInitializationVectorCrc32c?: boolean;
}

/** Response for `rawEncrypt`. */
export interface RawEncryptResponse {
  /** Encrypted data, base64 encoded. */
  ciphertext?: string;
  /** CRC32C checksum of `ciphertext`, as an int64 string. */
  ciphertextCrc32c?: string;
  /** Initialization vector generated during encryption, base64 encoded. */
  initializationVector?: string;
  /** CRC32C checksum of `initializationVector`, as an int64 string. */
  initializationVectorCrc32c?: string;
  /** Resource name of the version used for encryption. */
  name?: string;
  /** Protection level of the version used for encryption. */
  protectionLevel?: ProtectionLevel;
  /** Length of the authentication tag appended to the ciphertext. */
  tagLength?: number;
  /** Whether the AAD checksum was verified. */
  verifiedAdditionalAuthenticatedDataCrc32c?: boolean;
  /** Whether the initialization vector checksum was verified. */
  verifiedInitializationVectorCrc32c?: boolean;
  /** Whether the plaintext checksum was verified. */
  verifiedPlaintextCrc32c?: boolean;
}

/** Response for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  /** Subset of requested permissions the caller holds. */
  permissions?: string[];
}

/** Response for `verifyConnectivity`. */
export type VerifyConnectivityResponse = Record<string, never>;

// ---- list responses -------------------------------------------------------

/** Response for `projects.locations.list`. */
export interface ListLocationsResponse {
  /** Locations matching the request. */
  locations?: Location[];
  /** Standard next-page token. */
  nextPageToken?: string;
}

/** Response for `keyRings.list`. */
export interface ListKeyRingsResponse {
  /** The list of key rings. */
  keyRings?: KeyRing[];
  /** Token to retrieve the next page. */
  nextPageToken?: string;
  /** Total number of key rings that matched the query. */
  totalSize?: number;
}

/** Response for `cryptoKeys.list`. */
export interface ListCryptoKeysResponse {
  /** The list of crypto keys. */
  cryptoKeys?: CryptoKey[];
  /** Token to retrieve the next page. */
  nextPageToken?: string;
  /** Total number of crypto keys that matched the query. */
  totalSize?: number;
}

/** Response for `cryptoKeyVersions.list`. */
export interface ListCryptoKeyVersionsResponse {
  /** The list of key versions. */
  cryptoKeyVersions?: CryptoKeyVersion[];
  /** Token to retrieve the next page. */
  nextPageToken?: string;
  /** Total number of key versions that matched the query. */
  totalSize?: number;
}

/** Response for `importJobs.list`. */
export interface ListImportJobsResponse {
  /** The list of import jobs. */
  importJobs?: ImportJob[];
  /** Token to retrieve the next page. */
  nextPageToken?: string;
  /** Total number of import jobs that matched the query. */
  totalSize?: number;
}

/** Response for `ekmConnections.list`. */
export interface ListEkmConnectionsResponse {
  /** The list of EKM connections. */
  ekmConnections?: EkmConnection[];
  /** Token to retrieve the next page. */
  nextPageToken?: string;
  /** Total number of EKM connections that matched the query. */
  totalSize?: number;
}
