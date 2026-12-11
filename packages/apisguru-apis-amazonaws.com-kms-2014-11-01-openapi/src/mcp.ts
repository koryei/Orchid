/**
 * Semantic MCP server for AWS Key Management Service (2014-11-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Hostile input is screened before a schema ever sees it: prototype-polluting
 * keys, absurd nesting and oversized strings are refused, and schema failures
 * are summarised into a short, credential-free message.
 */
import { z } from "zod";
import {
  KmsClient,
  OPERATION_IDS,
  targetPath,
  type JsonObject,
  type KmsOperation,
} from "./client";
import {
  MAX_SCHEMA_ERRORS,
  assertSafeJson,
  isForbiddenKey,
  truncate,
} from "./guard";

const KEY_ID = z
  .string()
  .min(1)
  .max(2048)
  .describe("Identifies the KMS key by key ID, key ARN, alias name or alias ARN.");
const OPTIONAL_KEY_ID = KEY_ID.optional();
const GRANT_TOKENS = z
  .array(z.string().min(1))
  .max(10)
  .optional()
  .describe("Grant tokens for using a new grant before it achieves eventual consistency.");
const DRY_RUN = z
  .boolean()
  .optional()
  .describe("When true, checks that the request would succeed without making the change.");
const ENCRYPTION_CONTEXT = z
  .record(z.string())
  .optional()
  .describe("Non-secret key/value pairs used as additional authenticated data.");
const PLAINTEXT = z
  .string()
  .min(1)
  .max(4096)
  .describe("Plaintext data, Base64 encoded when using the HTTP API.");
const CIPHERTEXT = z
  .string()
  .min(1)
  .describe("Ciphertext blob, Base64 encoded when using the HTTP API.");
const LIMIT = z.number().int().positive().optional().describe("Maximum number of items to return.");
const MARKER = z
  .string()
  .optional()
  .describe("Pagination token from a previous truncated response.");
const GRANT_ID = z.string().min(1).max(128).describe("Unique identifier of a grant.");
const ALIAS_NAME = z.string().min(1).max(256).describe("Alias name beginning with alias/.");
const POLICY_NAME = z
  .string()
  .min(1)
  .describe("Name of the key policy; the only valid value is default.");
const POLICY = z.string().min(1).describe("Key policy document in JSON format.");
const REGION = z.string().min(1).describe("Amazon Web Services Region, for example us-east-1.");
const TAG = z
  .object({ TagKey: z.string().min(1).max(128), TagValue: z.string().max(256) })
  .describe("A tag key/value pair.");
const TAGS = z.array(TAG).max(50).describe("One or more tags.");
const TAG_KEYS = z.array(z.string().min(1).max(128)).min(1).describe("Keys of the tags to delete.");
const BYPASS = z.boolean().optional().describe("Skips the key policy lockout safety check.");
const MESSAGE = z
  .string()
  .min(1)
  .describe("Message or message digest, Base64 encoded when using the HTTP API.");
const MESSAGE_TYPE = z
  .enum(["RAW", "DIGEST"])
  .optional()
  .describe("Whether the message is a raw message or a digest.");
const SIGNATURE = z
  .string()
  .min(1)
  .describe("Signature to verify, Base64 encoded when using the HTTP API.");
const SIGNING_ALGORITHM = z
  .string()
  .min(1)
  .describe("Signing algorithm compatible with the KMS key, for example RSASSA_PSS_SHA_256.");
const MAC = z
  .string()
  .min(1)
  .describe("HMAC tag, Base64 encoded when using the HTTP API.");
const MAC_ALGORITHM = z
  .string()
  .min(1)
  .describe("MAC algorithm compatible with the HMAC KMS key, for example HMAC_SHA_256.");
const ENCRYPTION_ALGORITHM = z
  .string()
  .min(1)
  .optional()
  .describe("Encryption algorithm compatible with the KMS key, for example SYMMETRIC_DEFAULT.");
const RECIPIENT = z
  .object({
    KeyEncryptionAlgorithm: z.string().min(1),
    AttestationDocument: z.string().min(1),
  })
  .optional()
  .describe("Attestation document from a Nitro enclave and the algorithm used with its key.");
const NUMBER_OF_BYTES = z
  .number()
  .int()
  .min(1)
  .max(1024)
  .optional()
  .describe("Length of the generated key or random string in bytes.");
const DATA_KEY_SPEC = z.enum(["AES_128", "AES_256"]).optional().describe("Length of the data key.");
const KEY_PAIR_SPEC = z
  .string()
  .min(1)
  .describe("Type of the data key pair, for example RSA_2048 or ECC_NIST_P256.");
const CUSTOM_KEY_STORE_ID = z.string().min(1).max(64).describe("Identifies a custom key store.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KmsClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly summary: string;
  readonly shape: z.ZodRawShape;
}

const OPERATION_META: Record<KmsOperation, ToolMeta> = {
  CancelKeyDeletion: {
    summary: "Cancels the scheduled deletion of a KMS key.",
    shape: { keyId: KEY_ID },
  },
  ConnectCustomKeyStore: {
    summary: "Connects or reconnects a custom key store to its backing key store.",
    shape: { customKeyStoreId: CUSTOM_KEY_STORE_ID },
  },
  CreateAlias: {
    summary: "Creates a friendly alias name for a KMS key.",
    shape: { aliasName: ALIAS_NAME, targetKeyId: KEY_ID },
  },
  CreateCustomKeyStore: {
    summary: "Creates a custom key store backed by a key store you own and manage.",
    shape: {
      customKeyStoreName: z.string().min(1).max(256).describe("Friendly name of the key store."),
      cloudHsmClusterId: z.string().min(1).optional().describe("CloudHSM cluster for the key store."),
      trustAnchorCertificate: z.string().min(1).optional().describe("CloudHSM trust anchor PEM."),
      keyStorePassword: z.string().min(7).max(32).optional().describe("kmsuser password."),
      customKeyStoreType: z
        .enum(["AWS_CLOUDHSM", "EXTERNAL_KEY_STORE"])
        .optional()
        .describe("Type of custom key store."),
      xksProxyUriEndpoint: z.string().min(1).optional().describe("HTTPS endpoint of the XKS proxy."),
      xksProxyUriPath: z.string().min(1).optional().describe("Base path of the XKS proxy APIs."),
      xksProxyVpcEndpointServiceName: z
        .string()
        .min(1)
        .optional()
        .describe("VPC endpoint service name of the XKS proxy."),
      xksProxyAuthenticationCredential: z
        .object({ AccessKeyId: z.string().min(1), RawSecretAccessKey: z.string().min(1) })
        .optional()
        .describe("Authentication credential for the XKS proxy."),
      xksProxyConnectivity: z
        .enum(["PUBLIC_ENDPOINT", "VPC_ENDPOINT_SERVICE"])
        .optional()
        .describe("How KMS communicates with the XKS proxy."),
    },
  },
  CreateGrant: {
    summary: "Adds a grant that lets a principal use a KMS key.",
    shape: {
      keyId: KEY_ID,
      granteePrincipal: z.string().min(1).describe("Principal that receives the grant permissions."),
      retiringPrincipal: z.string().min(1).optional().describe("Principal allowed to retire the grant."),
      operations: z
        .array(z.string().min(1))
        .min(1)
        .describe("Operations the grant permits, for example Encrypt or Decrypt."),
      constraints: z
        .object({
          EncryptionContextEquals: z.record(z.string()).optional(),
          EncryptionContextSubset: z.record(z.string()).optional(),
        })
        .optional()
        .describe("Grant constraints restricting when the grant applies."),
      grantTokens: GRANT_TOKENS,
      name: z.string().min(1).max(256).optional().describe("Friendly name that avoids duplicates."),
      dryRun: DRY_RUN,
    },
  },
  CreateKey: {
    summary: "Creates a unique customer managed KMS key.",
    shape: {
      policy: POLICY.optional(),
      description: z.string().max(8192).optional().describe("Description of the KMS key."),
      keyUsage: z
        .enum(["ENCRYPT_DECRYPT", "SIGN_VERIFY", "GENERATE_VERIFY_MAC"])
        .optional()
        .describe("Cryptographic operations the key supports."),
      customerMasterKeySpec: z.string().min(1).optional().describe("Deprecated alias for keySpec."),
      keySpec: z
        .string()
        .min(1)
        .optional()
        .describe("Type of key material, for example SYMMETRIC_DEFAULT or RSA_2048."),
      origin: z
        .enum(["AWS_KMS", "EXTERNAL", "AWS_CLOUDHSM", "EXTERNAL_KEY_STORE"])
        .optional()
        .describe("Source of the key material."),
      customKeyStoreId: CUSTOM_KEY_STORE_ID.optional(),
      bypassPolicyLockoutSafetyCheck: BYPASS,
      tags: TAGS.optional(),
      multiRegion: z.boolean().optional().describe("Creates a multi-Region primary key."),
      xksKeyId: z.string().min(1).optional().describe("External key used as key material."),
    },
  },
  Decrypt: {
    summary: "Decrypts ciphertext produced by a KMS key.",
    shape: {
      ciphertextBlob: CIPHERTEXT,
      encryptionContext: ENCRYPTION_CONTEXT,
      grantTokens: GRANT_TOKENS,
      keyId: OPTIONAL_KEY_ID,
      encryptionAlgorithm: ENCRYPTION_ALGORITHM,
      recipient: RECIPIENT,
      dryRun: DRY_RUN,
    },
  },
  DeleteAlias: {
    summary: "Deletes an alias.",
    shape: { aliasName: ALIAS_NAME },
  },
  DeleteCustomKeyStore: {
    summary: "Deletes a custom key store.",
    shape: { customKeyStoreId: CUSTOM_KEY_STORE_ID },
  },
  DeleteImportedKeyMaterial: {
    summary: "Deletes previously imported key material.",
    shape: { keyId: KEY_ID },
  },
  DescribeCustomKeyStores: {
    summary: "Describes custom key stores in the account and Region.",
    shape: {
      customKeyStoreId: CUSTOM_KEY_STORE_ID.optional(),
      customKeyStoreName: z.string().min(1).max(256).optional().describe("Friendly key store name."),
      limit: LIMIT,
      marker: MARKER,
    },
  },
  DescribeKey: {
    summary: "Returns detailed metadata about a KMS key.",
    shape: { keyId: KEY_ID, grantTokens: GRANT_TOKENS },
  },
  DisableKey: {
    summary: "Disables a KMS key.",
    shape: { keyId: KEY_ID },
  },
  DisableKeyRotation: {
    summary: "Disables automatic rotation of a KMS key's key material.",
    shape: { keyId: KEY_ID },
  },
  DisconnectCustomKeyStore: {
    summary: "Disconnects a custom key store from its backing key store.",
    shape: { customKeyStoreId: CUSTOM_KEY_STORE_ID },
  },
  EnableKey: {
    summary: "Enables a KMS key.",
    shape: { keyId: KEY_ID },
  },
  EnableKeyRotation: {
    summary: "Enables automatic rotation of a KMS key's key material.",
    shape: {
      keyId: KEY_ID,
      rotationPeriodInDays: z
        .number()
        .int()
        .min(90)
        .max(2560)
        .optional()
        .describe("Rotation period in days."),
    },
  },
  Encrypt: {
    summary: "Encrypts up to 4096 bytes of plaintext with a KMS key.",
    shape: {
      keyId: KEY_ID,
      plaintext: PLAINTEXT,
      encryptionContext: ENCRYPTION_CONTEXT,
      grantTokens: GRANT_TOKENS,
      encryptionAlgorithm: ENCRYPTION_ALGORITHM,
      dryRun: DRY_RUN,
    },
  },
  GenerateDataKey: {
    summary: "Generates a symmetric data key with its encrypted copy.",
    shape: {
      keyId: KEY_ID,
      encryptionContext: ENCRYPTION_CONTEXT,
      numberOfBytes: NUMBER_OF_BYTES,
      keySpec: DATA_KEY_SPEC,
      grantTokens: GRANT_TOKENS,
      recipient: RECIPIENT,
      dryRun: DRY_RUN,
    },
  },
  GenerateDataKeyPair: {
    summary: "Generates an asymmetric data key pair with the encrypted private key.",
    shape: {
      encryptionContext: ENCRYPTION_CONTEXT,
      keyId: KEY_ID,
      keyPairSpec: KEY_PAIR_SPEC,
      grantTokens: GRANT_TOKENS,
      recipient: RECIPIENT,
      dryRun: DRY_RUN,
    },
  },
  GenerateDataKeyPairWithoutPlaintext: {
    summary: "Generates a data key pair without the plaintext private key.",
    shape: {
      encryptionContext: ENCRYPTION_CONTEXT,
      keyId: KEY_ID,
      keyPairSpec: KEY_PAIR_SPEC,
      grantTokens: GRANT_TOKENS,
      dryRun: DRY_RUN,
    },
  },
  GenerateDataKeyWithoutPlaintext: {
    summary: "Generates an encrypted data key without a plaintext copy.",
    shape: {
      keyId: KEY_ID,
      encryptionContext: ENCRYPTION_CONTEXT,
      keySpec: DATA_KEY_SPEC,
      numberOfBytes: NUMBER_OF_BYTES,
      grantTokens: GRANT_TOKENS,
      dryRun: DRY_RUN,
    },
  },
  GenerateMac: {
    summary: "Generates an HMAC for a message with an HMAC KMS key.",
    shape: {
      message: MESSAGE,
      keyId: KEY_ID,
      macAlgorithm: MAC_ALGORITHM,
      grantTokens: GRANT_TOKENS,
      dryRun: DRY_RUN,
    },
  },
  GenerateRandom: {
    summary: "Returns a cryptographically secure random byte string.",
    shape: {
      numberOfBytes: NUMBER_OF_BYTES,
      customKeyStoreId: CUSTOM_KEY_STORE_ID.optional(),
      recipient: RECIPIENT,
    },
  },
  GetKeyPolicy: {
    summary: "Returns a key policy attached to a KMS key.",
    shape: { keyId: KEY_ID, policyName: POLICY_NAME },
  },
  GetKeyRotationStatus: {
    summary: "Returns whether key rotation is enabled for a KMS key.",
    shape: { keyId: KEY_ID },
  },
  GetParametersForImport: {
    summary: "Returns the wrapping public key and import token for importing key material.",
    shape: {
      keyId: KEY_ID,
      wrappingAlgorithm: z
        .string()
        .min(1)
        .describe("Wrapping algorithm, for example RSAES_OAEP_SHA_256."),
      wrappingKeySpec: z.string().min(1).describe("Wrapping key spec, for example RSA_2048."),
    },
  },
  GetPublicKey: {
    summary: "Returns the public key of an asymmetric KMS key.",
    shape: { keyId: KEY_ID, grantTokens: GRANT_TOKENS },
  },
  ImportKeyMaterial: {
    summary: "Imports key material into an existing KMS key.",
    shape: {
      keyId: KEY_ID,
      importToken: CIPHERTEXT.describe("Import token from GetParametersForImport."),
      encryptedKeyMaterial: CIPHERTEXT.describe("Key material encrypted with the wrapping key."),
      validTo: z.number().int().optional().describe("Date and time when the key material expires."),
      expirationModel: z
        .enum(["KEY_MATERIAL_EXPIRES", "KEY_MATERIAL_DOES_NOT_EXPIRE"])
        .optional()
        .describe("Whether the imported key material expires."),
    },
  },
  ListAliases: {
    summary: "Lists aliases in the account and Region.",
    shape: { keyId: OPTIONAL_KEY_ID, limit: LIMIT, marker: MARKER },
  },
  ListGrants: {
    summary: "Lists grants for a KMS key.",
    shape: {
      limit: LIMIT,
      marker: MARKER,
      keyId: KEY_ID,
      grantId: GRANT_ID.optional(),
      granteePrincipal: z.string().min(1).optional().describe("Filters grants by grantee principal."),
    },
  },
  ListKeyPolicies: {
    summary: "Lists the names of the key policies attached to a KMS key.",
    shape: { keyId: KEY_ID, limit: LIMIT, marker: MARKER },
  },
  ListKeys: {
    summary: "Lists KMS keys in the account and Region.",
    shape: { limit: LIMIT, marker: MARKER },
  },
  ListResourceTags: {
    summary: "Lists the tags attached to a KMS key.",
    shape: { keyId: KEY_ID, limit: LIMIT, marker: MARKER },
  },
  ListRetirableGrants: {
    summary: "Lists grants a principal is allowed to retire.",
    shape: {
      limit: LIMIT,
      marker: MARKER,
      retiringPrincipal: z.string().min(1).describe("Principal whose retirable grants are listed."),
    },
  },
  PutKeyPolicy: {
    summary: "Attaches a key policy to a KMS key.",
    shape: { keyId: KEY_ID, policyName: POLICY_NAME, policy: POLICY, bypassPolicyLockoutSafetyCheck: BYPASS },
  },
  ReEncrypt: {
    summary: "Reencrypts ciphertext from one KMS key to another.",
    shape: {
      ciphertextBlob: CIPHERTEXT,
      sourceEncryptionContext: ENCRYPTION_CONTEXT,
      sourceKeyId: OPTIONAL_KEY_ID,
      destinationKeyId: KEY_ID,
      destinationEncryptionContext: ENCRYPTION_CONTEXT,
      sourceEncryptionAlgorithm: ENCRYPTION_ALGORITHM,
      destinationEncryptionAlgorithm: ENCRYPTION_ALGORITHM,
      grantTokens: GRANT_TOKENS,
      dryRun: DRY_RUN,
    },
  },
  ReplicateKey: {
    summary: "Replicates a multi-Region key into another Region.",
    shape: {
      keyId: KEY_ID,
      replicaRegion: REGION,
      policy: POLICY.optional(),
      bypassPolicyLockoutSafetyCheck: BYPASS,
      description: z.string().max(8192).optional().describe("Description of the replica key."),
      tags: TAGS.optional(),
    },
  },
  RetireGrant: {
    summary: "Retires a grant.",
    shape: {
      grantToken: z.string().min(1).optional().describe("Token that identifies the grant to retire."),
      keyId: OPTIONAL_KEY_ID,
      grantId: GRANT_ID.optional(),
      dryRun: DRY_RUN,
    },
  },
  RevokeGrant: {
    summary: "Revokes a grant by deleting it.",
    shape: { keyId: KEY_ID, grantId: GRANT_ID, dryRun: DRY_RUN },
  },
  ScheduleKeyDeletion: {
    summary: "Schedules the deletion of a KMS key.",
    shape: {
      keyId: KEY_ID,
      pendingWindowInDays: z
        .number()
        .int()
        .min(7)
        .max(30)
        .optional()
        .describe("Waiting period before deletion, from 7 to 30 days."),
    },
  },
  Sign: {
    summary: "Signs a message or digest with an asymmetric KMS key.",
    shape: {
      keyId: KEY_ID,
      message: MESSAGE,
      messageType: MESSAGE_TYPE,
      grantTokens: GRANT_TOKENS,
      signingAlgorithm: SIGNING_ALGORITHM,
      dryRun: DRY_RUN,
    },
  },
  TagResource: {
    summary: "Adds or edits tags on a KMS key.",
    shape: { keyId: KEY_ID, tags: TAGS },
  },
  UntagResource: {
    summary: "Deletes tags from a KMS key.",
    shape: { keyId: KEY_ID, tagKeys: TAG_KEYS },
  },
  UpdateAlias: {
    summary: "Associates an existing alias with a different KMS key.",
    shape: { aliasName: ALIAS_NAME, targetKeyId: KEY_ID },
  },
  UpdateCustomKeyStore: {
    summary: "Changes the properties of a custom key store.",
    shape: {
      customKeyStoreId: CUSTOM_KEY_STORE_ID,
      newCustomKeyStoreName: z.string().min(1).max(256).optional().describe("New friendly name."),
      keyStorePassword: z.string().min(7).max(32).optional().describe("New kmsuser password."),
      cloudHsmClusterId: z.string().min(1).optional().describe("New CloudHSM cluster ID."),
      xksProxyUriEndpoint: z.string().min(1).optional().describe("New XKS proxy endpoint."),
      xksProxyUriPath: z.string().min(1).optional().describe("New XKS proxy base path."),
      xksProxyVpcEndpointServiceName: z
        .string()
        .min(1)
        .optional()
        .describe("New VPC endpoint service name."),
      xksProxyAuthenticationCredential: z
        .object({ AccessKeyId: z.string().min(1), RawSecretAccessKey: z.string().min(1) })
        .optional()
        .describe("New XKS proxy authentication credential."),
      xksProxyConnectivity: z
        .enum(["PUBLIC_ENDPOINT", "VPC_ENDPOINT_SERVICE"])
        .optional()
        .describe("New XKS proxy connectivity method."),
    },
  },
  UpdateKeyDescription: {
    summary: "Updates the description of a KMS key.",
    shape: { keyId: KEY_ID, description: z.string().max(8192).describe("New key description.") },
  },
  UpdatePrimaryRegion: {
    summary: "Changes the primary Region of a multi-Region key.",
    shape: { keyId: KEY_ID, primaryRegion: REGION },
  },
  Verify: {
    summary: "Verifies a signature produced by the Sign operation.",
    shape: {
      keyId: KEY_ID,
      message: MESSAGE,
      messageType: MESSAGE_TYPE,
      signature: SIGNATURE,
      signingAlgorithm: SIGNING_ALGORITHM,
      grantTokens: GRANT_TOKENS,
      dryRun: DRY_RUN,
    },
  },
  VerifyMac: {
    summary: "Verifies an HMAC for a message and HMAC KMS key.",
    shape: {
      message: MESSAGE,
      keyId: KEY_ID,
      macAlgorithm: MAC_ALGORITHM,
      mac: MAC,
      grantTokens: GRANT_TOKENS,
      dryRun: DRY_RUN,
    },
  },
};

/** One endpoint row: the operation id plus the schema fields it accepts. */
interface EndpointRow {
  readonly operationId: KmsOperation;
  readonly schema: z.ZodObject<z.ZodRawShape>;
  readonly summary: string;
}

const ENDPOINT_ROWS: ReadonlyArray<EndpointRow> = OPERATION_IDS.map((operationId) => {
  const meta = OPERATION_META[operationId];
  return { operationId, schema: z.object(meta.shape).strict(), summary: meta.summary };
});

const ROW_BY_ID: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINT_ROWS.map((row) => [row.operationId, row])
);

/** Converts camelCase tool input into the PascalCase KMS JSON body. */
export function toRequestBody(input: JsonObject): JsonObject {
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    body[`${key.charAt(0).toUpperCase()}${key.slice(1)}`] = value;
  }
  return body;
}

type JsonCall = (client: KmsClient, body: JsonObject) => Promise<unknown>;

function call<T>(fn: (input: T) => Promise<unknown>, body: JsonObject): Promise<unknown> {
  return fn(body as T);
}

const OPERATION_CALLS: Record<KmsOperation, JsonCall> = {
  CancelKeyDeletion: (c, b) => call(c.cancelKeyDeletion.bind(c), b),
  ConnectCustomKeyStore: (c, b) => call(c.connectCustomKeyStore.bind(c), b),
  CreateAlias: (c, b) => call(c.createAlias.bind(c), b),
  CreateCustomKeyStore: (c, b) => call(c.createCustomKeyStore.bind(c), b),
  CreateGrant: (c, b) => call(c.createGrant.bind(c), b),
  CreateKey: (c, b) => call(c.createKey.bind(c), b),
  Decrypt: (c, b) => call(c.decrypt.bind(c), b),
  DeleteAlias: (c, b) => call(c.deleteAlias.bind(c), b),
  DeleteCustomKeyStore: (c, b) => call(c.deleteCustomKeyStore.bind(c), b),
  DeleteImportedKeyMaterial: (c, b) => call(c.deleteImportedKeyMaterial.bind(c), b),
  DescribeCustomKeyStores: (c, b) => call(c.describeCustomKeyStores.bind(c), b),
  DescribeKey: (c, b) => call(c.describeKey.bind(c), b),
  DisableKey: (c, b) => call(c.disableKey.bind(c), b),
  DisableKeyRotation: (c, b) => call(c.disableKeyRotation.bind(c), b),
  DisconnectCustomKeyStore: (c, b) => call(c.disconnectCustomKeyStore.bind(c), b),
  EnableKey: (c, b) => call(c.enableKey.bind(c), b),
  EnableKeyRotation: (c, b) => call(c.enableKeyRotation.bind(c), b),
  Encrypt: (c, b) => call(c.encrypt.bind(c), b),
  GenerateDataKey: (c, b) => call(c.generateDataKey.bind(c), b),
  GenerateDataKeyPair: (c, b) => call(c.generateDataKeyPair.bind(c), b),
  GenerateDataKeyPairWithoutPlaintext: (c, b) =>
    call(c.generateDataKeyPairWithoutPlaintext.bind(c), b),
  GenerateDataKeyWithoutPlaintext: (c, b) => call(c.generateDataKeyWithoutPlaintext.bind(c), b),
  GenerateMac: (c, b) => call(c.generateMac.bind(c), b),
  GenerateRandom: (c, b) => call(c.generateRandom.bind(c), b),
  GetKeyPolicy: (c, b) => call(c.getKeyPolicy.bind(c), b),
  GetKeyRotationStatus: (c, b) => call(c.getKeyRotationStatus.bind(c), b),
  GetParametersForImport: (c, b) => call(c.getParametersForImport.bind(c), b),
  GetPublicKey: (c, b) => call(c.getPublicKey.bind(c), b),
  ImportKeyMaterial: (c, b) => call(c.importKeyMaterial.bind(c), b),
  ListAliases: (c, b) => call(c.listAliases.bind(c), b),
  ListGrants: (c, b) => call(c.listGrants.bind(c), b),
  ListKeyPolicies: (c, b) => call(c.listKeyPolicies.bind(c), b),
  ListKeys: (c, b) => call(c.listKeys.bind(c), b),
  ListResourceTags: (c, b) => call(c.listResourceTags.bind(c), b),
  ListRetirableGrants: (c, b) => call(c.listRetirableGrants.bind(c), b),
  PutKeyPolicy: (c, b) => call(c.putKeyPolicy.bind(c), b),
  ReEncrypt: (c, b) => call(c.reEncrypt.bind(c), b),
  ReplicateKey: (c, b) => call(c.replicateKey.bind(c), b),
  RetireGrant: (c, b) => call(c.retireGrant.bind(c), b),
  RevokeGrant: (c, b) => call(c.revokeGrant.bind(c), b),
  ScheduleKeyDeletion: (c, b) => call(c.scheduleKeyDeletion.bind(c), b),
  Sign: (c, b) => call(c.sign.bind(c), b),
  TagResource: (c, b) => call(c.tagResource.bind(c), b),
  UntagResource: (c, b) => call(c.untagResource.bind(c), b),
  UpdateAlias: (c, b) => call(c.updateAlias.bind(c), b),
  UpdateCustomKeyStore: (c, b) => call(c.updateCustomKeyStore.bind(c), b),
  UpdateKeyDescription: (c, b) => call(c.updateKeyDescription.bind(c), b),
  UpdatePrimaryRegion: (c, b) => call(c.updatePrimaryRegion.bind(c), b),
  Verify: (c, b) => call(c.verify.bind(c), b),
  VerifyMac: (c, b) => call(c.verifyMac.bind(c), b),
};

/**
 * Converts schema issues into one bounded message. Issue paths and codes are
 * short fixed strings, so a hostile payload cannot inflate the message and
 * nothing from the rejected value is echoed back.
 */
export function summarizeIssues(issues: ReadonlyArray<z.ZodIssue>): string {
  const parts = issues.slice(0, MAX_SCHEMA_ERRORS).map((issue) => {
    const where = issue.path.map((segment) => String(segment)).join(".");
    return `${where.length === 0 ? "input" : truncate(where, 96)}: ${issue.code}`;
  });
  const extra = issues.length > MAX_SCHEMA_ERRORS ? ` (+${issues.length - MAX_SCHEMA_ERRORS} more)` : "";
  return `Invalid MCP tool input (${issues.length} issue${issues.length === 1 ? "" : "s"}): ${parts.join("; ")}${extra}`;
}

/** Removes prototype-polluting keys from a nested plain-object value. */
export function sanitizeInput(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeInput);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (isForbiddenKey(key)) {
      continue;
    }
    out[key] = sanitizeInput(child);
  }
  return out;
}

/** Validates raw tool input, refusing hostile payloads before schema parsing. */
export function parseToolInput<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown
): z.output<Schema> {
  const clean = sanitizeInput(input);
  assertSafeJson(clean);
  const result = schema.safeParse(clean);
  if (!result.success) {
    throw new Error(summarizeIssues(result.error.issues));
  }
  return result.data as z.output<Schema>;
}

let sharedClient: KmsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KmsClient {
  if (sharedClient === null) {
    sharedClient = new KmsClient();
  }
  return sharedClient;
}

function buildTool(row: EndpointRow): McpTool {
  const { operationId, schema, summary } = row;
  return {
    name: operationId,
    description: `${summary} Calls POST ${targetPath(operationId)}.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema: schema,
    handler: (input: unknown, client?: KmsClient): Promise<unknown> => {
      const parsed = parseToolInput(schema, input) as JsonObject;
      const active = client ?? getSharedClient();
      return OPERATION_CALLS[operationId](active, toRequestBody(parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = ENDPOINT_ROWS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: KmsClient
): Promise<unknown> {
  const row = ROW_BY_ID.get(name);
  if (row === undefined) {
    throw new Error(`Unknown MCP tool: ${truncate(name)}`);
  }
  const tool = findTool(row.operationId);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${truncate(name)}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
