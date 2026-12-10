/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud KMS API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link CloudKmsClient}.
 */
import { z } from "zod";
import { CloudKmsClient } from "./client";

/** A single MCP tool exposing one Cloud KMS operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CloudKmsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CloudKmsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: CloudKmsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** A Google Cloud resource name such as `projects/p/locations/l/keyRings/r`. */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Fully qualified Google Cloud resource name, e.g. projects/my-project/locations/global/keyRings/ring");

/** A base64 encoded byte string, as used by every Cloud KMS payload field. */
const bytes = z.string().describe("Base64 encoded bytes");

/** An int64 encoded as a decimal string (Cloud KMS CRC32C fields). */
const int64String = z.string().regex(/^-?\d+$/).describe("int64 value encoded as a decimal string");

/** CRC32C checksum paired with an optional byte payload. */
const crc32c = int64String.optional();

const protectionLevel = z
  .enum(["PROTECTION_LEVEL_UNSPECIFIED", "SOFTWARE", "HSM", "EXTERNAL", "EXTERNAL_VPC"])
  .describe("Protection level of the key version");

const versionAlgorithm = z
  .enum([
    "CRYPTO_KEY_VERSION_ALGORITHM_UNSPECIFIED",
    "GOOGLE_SYMMETRIC_ENCRYPTION",
    "AES_128_GCM",
    "AES_256_GCM",
    "AES_128_CBC",
    "AES_256_CBC",
    "AES_128_CTR",
    "AES_256_CTR",
    "RSA_SIGN_PSS_2048_SHA256",
    "RSA_SIGN_PSS_3072_SHA256",
    "RSA_SIGN_PSS_4096_SHA256",
    "RSA_SIGN_PSS_4096_SHA512",
    "RSA_SIGN_PKCS1_2048_SHA256",
    "RSA_SIGN_PKCS1_3072_SHA256",
    "RSA_SIGN_PKCS1_4096_SHA256",
    "RSA_SIGN_PKCS1_4096_SHA512",
    "RSA_SIGN_RAW_PKCS1_2048",
    "RSA_SIGN_RAW_PKCS1_3072",
    "RSA_SIGN_RAW_PKCS1_4096",
    "RSA_DECRYPT_OAEP_2048_SHA256",
    "RSA_DECRYPT_OAEP_3072_SHA256",
    "RSA_DECRYPT_OAEP_4096_SHA256",
    "RSA_DECRYPT_OAEP_4096_SHA512",
    "RSA_DECRYPT_OAEP_2048_SHA1",
    "RSA_DECRYPT_OAEP_3072_SHA1",
    "RSA_DECRYPT_OAEP_4096_SHA1",
    "EC_SIGN_P256_SHA256",
    "EC_SIGN_P384_SHA384",
    "EC_SIGN_SECP256K1_SHA256",
    "HMAC_SHA256",
    "HMAC_SHA1",
    "HMAC_SHA384",
    "HMAC_SHA512",
    "HMAC_SHA224",
    "EXTERNAL_SYMMETRIC_ENCRYPTION",
  ])
  .describe("Algorithm of a key version");

const versionState = z
  .enum([
    "CRYPTO_KEY_VERSION_STATE_UNSPECIFIED",
    "PENDING_GENERATION",
    "ENABLED",
    "DISABLED",
    "DESTROYED",
    "DESTROY_SCHEDULED",
    "PENDING_IMPORT",
    "IMPORT_FAILED",
    "GENERATION_FAILED",
    "PENDING_EXTERNAL_DESTRUCTION",
    "EXTERNAL_DESTRUCTION_FAILED",
  ])
  .describe("Lifecycle state of a key version");

const versionView = z
  .enum(["CRYPTO_KEY_VERSION_VIEW_UNSPECIFIED", "FULL"])
  .describe("Fields to include in listed key versions");

/** The `google.api` discovery query parameters accepted by every method. */
const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector for a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().optional().describe("Quota bucket for the request"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
};

// ---- request body schemas -------------------------------------------------

const keyVersionBody = z
  .object({
    state: versionState.optional(),
    name: z.string().optional().describe("Output only resource name"),
    algorithm: versionAlgorithm.optional(),
    protectionLevel: protectionLevel.optional(),
  })
  .strict()
  .describe("CryptoKeyVersion fields to create or update");

const keyRingBody = z.object({ name: z.string().optional() }).strict().describe("KeyRing to create");

const cryptoKeyBody = z
  .object({
    purpose: z
      .enum([
        "CRYPTO_KEY_PURPOSE_UNSPECIFIED",
        "ENCRYPT_DECRYPT",
        "ASYMMETRIC_SIGN",
        "ASYMMETRIC_DECRYPT",
        "RAW_ENCRYPT_DECRYPT",
        "MAC",
      ])
      .optional()
      .describe("Immutable purpose of the key"),
    versionTemplate: z
      .object({ algorithm: versionAlgorithm.optional(), protectionLevel: protectionLevel.optional() })
      .strict()
      .optional()
      .describe("Template for new key versions"),
    labels: z.record(z.string(), z.string()).optional().describe("User defined labels"),
    rotationPeriod: z.string().optional().describe("Rotation period as a protobuf duration, e.g. 7776000s"),
    nextRotationTime: z.string().optional().describe("Next rotation time, RFC 3339"),
    importOnly: z.boolean().optional().describe("Whether only imported versions are allowed"),
  })
  .strict()
  .describe("CryptoKey to create");

const importJobBody = z
  .object({
    importMethod: z
      .enum([
        "IMPORT_METHOD_UNSPECIFIED",
        "RSA_OAEP_3072_SHA1_AES_256",
        "RSA_OAEP_4096_SHA1_AES_256",
        "RSA_OAEP_3072_SHA256_AES_256",
        "RSA_OAEP_4096_SHA256_AES_256",
        "RSA_OAEP_3072_SHA256",
        "RSA_OAEP_4096_SHA256",
      ])
      .optional()
      .describe("Wrapping method for incoming key material"),
    protectionLevel: protectionLevel.optional(),
  })
  .strict()
  .describe("ImportJob to create");

const certificateBody = z
  .object({
    rawDer: bytes.describe("Raw certificate bytes in DER format"),
    parsed: z.boolean().optional(),
    issuer: z.string().optional(),
    subject: z.string().optional(),
    subjectAlternativeDnsNames: z.array(z.string()).optional(),
    notBeforeTime: z.string().optional(),
    notAfterTime: z.string().optional(),
    serialNumber: z.string().optional(),
    sha256Fingerprint: z.string().optional(),
  })
  .strict();

const ekmConnectionBody = z
  .object({
    cryptoSpacePath: z.string().optional().describe("EKM crypto space this connection maps to"),
    keyManagementMode: z
      .enum(["KEY_MANAGEMENT_MODE_UNSPECIFIED", "MANUAL", "CLOUD_KMS"])
      .optional()
      .describe("Who performs control plane operations on the EKM"),
    etag: z.string().optional(),
    serviceResolvers: z
      .array(
        z
          .object({
            hostname: z.string().min(1).describe("Hostname of the EKM replica"),
            serviceDirectoryService: z.string().min(1).describe("Service Directory service resource name"),
            endpointFilter: z.string().optional(),
            serverCertificates: z.array(certificateBody).max(10).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict()
  .describe("EkmConnection to create");

const generateRandomBytesBody = z
  .object({
    lengthBytes: z.number().int().min(8).max(1024).optional().describe("Number of random bytes, 8 to 1024"),
    protectionLevel: protectionLevel.optional(),
  })
  .strict();

const importKeyVersionBody = z
  .object({
    importJob: resourceName.describe("ImportJob that wrapped this key material"),
    algorithm: versionAlgorithm.optional(),
    cryptoKeyVersion: resourceName.optional().describe("Existing version to import into"),
    wrappedKey: bytes.optional(),
    rsaAesWrappedKey: bytes.optional(),
  })
  .strict();

const encryptBody = z
  .object({
    plaintext: bytes.describe("Data to encrypt"),
    plaintextCrc32c: crc32c,
    additionalAuthenticatedData: bytes.optional(),
    additionalAuthenticatedDataCrc32c: crc32c,
  })
  .strict();

const decryptBody = z
  .object({
    ciphertext: bytes.describe("Ciphertext returned by encrypt"),
    ciphertextCrc32c: crc32c,
    additionalAuthenticatedData: bytes.optional(),
    additionalAuthenticatedDataCrc32c: crc32c,
  })
  .strict();

const asymmetricSignBody = z
  .object({
    data: bytes.optional(),
    dataCrc32c: crc32c,
    digest: z
      .object({ sha256: bytes.optional(), sha384: bytes.optional(), sha512: bytes.optional() })
      .strict()
      .optional(),
    digestCrc32c: crc32c,
  })
  .strict();

const asymmetricDecryptBody = z
  .object({ ciphertext: bytes, ciphertextCrc32c: crc32c })
  .strict();

const macSignBody = z.object({ data: bytes, dataCrc32c: crc32c }).strict();

const macVerifyBody = z
  .object({ data: bytes, dataCrc32c: crc32c, mac: bytes, macCrc32c: crc32c })
  .strict();

const rawEncryptBody = z
  .object({
    plaintext: bytes,
    plaintextCrc32c: crc32c,
    additionalAuthenticatedData: bytes.optional(),
    additionalAuthenticatedDataCrc32c: crc32c,
    initializationVector: bytes.optional(),
    initializationVectorCrc32c: crc32c,
  })
  .strict();

const rawDecryptBody = z
  .object({
    ciphertext: bytes,
    ciphertextCrc32c: crc32c,
    initializationVector: bytes,
    initializationVectorCrc32c: crc32c,
    additionalAuthenticatedData: bytes.optional(),
    additionalAuthenticatedDataCrc32c: crc32c,
    tagLength: z.number().int().nonnegative().optional(),
  })
  .strict();

const emptyBody = z.object({}).strict().optional().describe("This method takes no request body fields");

const policyBody = z
  .object({
    version: z.number().int().optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string(),
            members: z.array(z.string()),
            condition: z
              .object({
                expression: z.string(),
                title: z.string().optional(),
                description: z.string().optional(),
                location: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z
                      .enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"])
                      .optional(),
                    exemptedMembers: z.array(z.string()).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
      )
      .optional(),
    etag: bytes.optional(),
  })
  .strict();

const setIamPolicyBody = z
  .object({ policy: policyBody, updateMask: z.string().optional() })
  .strict();

const updatePrimaryVersionBody = z.object({ cryptoKeyVersionId: z.string().min(1) }).strict();

const testIamPermissionsBody = z.object({ permissions: z.array(z.string()).optional() }).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "generate_random_bytes",
    description: "Generates random bytes using the Cloud KMS randomness source in a location.",
    method: "POST",
    path: "/v1/{location}:generateRandomBytes",
    inputSchema: z
      .object({
        location: resourceName.describe("Location, e.g. projects/my-project/locations/us-central1"),
        body: generateRandomBytesBody,
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) => client.generateRandomBytes(input.location, input.body, input.query),
  }),
  defineTool({
    name: "get_import_job",
    description: "Returns metadata for a given ImportJob.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, query: z.object(commonQuery).strict().optional() }).strict(),
    handler: (input, client) => client.getImportJob(input.name, input.query),
  }),
  defineTool({
    name: "update_crypto_key_version",
    description:
      "Updates a CryptoKeyVersion's metadata; state may be changed between ENABLED and DISABLED with this method.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        body: keyVersionBody,
        updateMask: z.string().optional().describe("Fields to update"),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateCryptoKeyVersion(input.name, input.body, { ...input.query, updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported locations for Cloud KMS.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName.describe("The resource that owns the locations collection"),
        filter: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        ...input.query,
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "get_public_key",
    description:
      "Returns the public key for a CryptoKeyVersion whose purpose is ASYMMETRIC_SIGN or ASYMMETRIC_DECRYPT.",
    method: "GET",
    path: "/v1/{name}/publicKey",
    inputSchema: z.object({ name: resourceName, query: z.object(commonQuery).strict().optional() }).strict(),
    handler: (input, client) => client.getPublicKey(input.name, input.query),
  }),
  defineTool({
    name: "asymmetric_decrypt",
    description: "Decrypts data that was encrypted with a public key of an ASYMMETRIC_DECRYPT version.",
    method: "POST",
    path: "/v1/{name}:asymmetricDecrypt",
    inputSchema: z
      .object({ name: resourceName, body: asymmetricDecryptBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.asymmetricDecrypt(input.name, input.body, input.query),
  }),
  defineTool({
    name: "asymmetric_sign",
    description: "Signs data using a CryptoKeyVersion with purpose ASYMMETRIC_SIGN.",
    method: "POST",
    path: "/v1/{name}:asymmetricSign",
    inputSchema: z
      .object({ name: resourceName, body: asymmetricSignBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.asymmetricSign(input.name, input.body, input.query),
  }),
  defineTool({
    name: "decrypt",
    description: "Decrypts data that was protected by encrypt using an ENCRYPT_DECRYPT CryptoKey.",
    method: "POST",
    path: "/v1/{name}:decrypt",
    inputSchema: z
      .object({ name: resourceName, body: decryptBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.decrypt(input.name, input.body, input.query),
  }),
  defineTool({
    name: "destroy_crypto_key_version",
    description: "Schedules a CryptoKeyVersion for destruction, moving it to DESTROY_SCHEDULED.",
    method: "POST",
    path: "/v1/{name}:destroy",
    inputSchema: z
      .object({ name: resourceName, body: emptyBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.destroyCryptoKeyVersion(input.name, input.body, input.query),
  }),
  defineTool({
    name: "encrypt",
    description: "Encrypts data so that it can only be recovered by a call to decrypt.",
    method: "POST",
    path: "/v1/{name}:encrypt",
    inputSchema: z
      .object({ name: resourceName, body: encryptBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.encrypt(input.name, input.body, input.query),
  }),
  defineTool({
    name: "mac_sign",
    description: "Signs data using a CryptoKeyVersion with purpose MAC, producing a tag.",
    method: "POST",
    path: "/v1/{name}:macSign",
    inputSchema: z
      .object({ name: resourceName, body: macSignBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.macSign(input.name, input.body, input.query),
  }),
  defineTool({
    name: "mac_verify",
    description: "Verifies a MAC tag against data using a CryptoKeyVersion with purpose MAC.",
    method: "POST",
    path: "/v1/{name}:macVerify",
    inputSchema: z
      .object({ name: resourceName, body: macVerifyBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.macVerify(input.name, input.body, input.query),
  }),
  defineTool({
    name: "raw_decrypt",
    description: "Decrypts data that was encrypted using raw cryptographic primitives.",
    method: "POST",
    path: "/v1/{name}:rawDecrypt",
    inputSchema: z
      .object({ name: resourceName, body: rawDecryptBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.rawDecrypt(input.name, input.body, input.query),
  }),
  defineTool({
    name: "raw_encrypt",
    description: "Encrypts data using portable cryptographic primitives.",
    method: "POST",
    path: "/v1/{name}:rawEncrypt",
    inputSchema: z
      .object({ name: resourceName, body: rawEncryptBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.rawEncrypt(input.name, input.body, input.query),
  }),
  defineTool({
    name: "restore_crypto_key_version",
    description: "Restores a CryptoKeyVersion in DESTROY_SCHEDULED state back to DISABLED.",
    method: "POST",
    path: "/v1/{name}:restore",
    inputSchema: z
      .object({ name: resourceName, body: emptyBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.restoreCryptoKeyVersion(input.name, input.body, input.query),
  }),
  defineTool({
    name: "update_primary_version",
    description: "Updates the CryptoKey version that will be used by encrypt.",
    method: "POST",
    path: "/v1/{name}:updatePrimaryVersion",
    inputSchema: z
      .object({
        name: resourceName,
        body: updatePrimaryVersionBody,
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) => client.updateCryptoKeyPrimaryVersion(input.name, input.body, input.query),
  }),
  defineTool({
    name: "verify_ekm_connectivity",
    description: "Verifies that Cloud KMS can connect to the external key manager of an EkmConnection.",
    method: "GET",
    path: "/v1/{name}:verifyConnectivity",
    inputSchema: z.object({ name: resourceName, query: z.object(commonQuery).strict().optional() }).strict(),
    handler: (input, client) => client.verifyEkmConnectivity(input.name, input.query),
  }),
  defineTool({
    name: "list_crypto_key_versions",
    description: "Lists the CryptoKeyVersions of a CryptoKey.",
    method: "GET",
    path: "/v1/{parent}/cryptoKeyVersions",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        view: versionView.optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listCryptoKeyVersions(input.parent, {
        ...input.query,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "create_crypto_key_version",
    description: "Creates a new CryptoKeyVersion in a CryptoKey, assigning the next sequential id.",
    method: "POST",
    path: "/v1/{parent}/cryptoKeyVersions",
    inputSchema: z
      .object({ parent: resourceName, body: keyVersionBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.createCryptoKeyVersion(input.parent, input.body, input.query),
  }),
  defineTool({
    name: "import_crypto_key_version",
    description: "Imports wrapped key material into a CryptoKeyVersion.",
    method: "POST",
    path: "/v1/{parent}/cryptoKeyVersions:import",
    inputSchema: z
      .object({ parent: resourceName, body: importKeyVersionBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.importCryptoKeyVersion(input.parent, input.body, input.query),
  }),
  defineTool({
    name: "list_crypto_keys",
    description: "Lists the CryptoKeys of a KeyRing.",
    method: "GET",
    path: "/v1/{parent}/cryptoKeys",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        versionView: versionView.optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listCryptoKeys(input.parent, {
        ...input.query,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        versionView: input.versionView,
      }),
  }),
  defineTool({
    name: "create_crypto_key",
    description: "Creates a new CryptoKey within a KeyRing; purpose and version template algorithm are required.",
    method: "POST",
    path: "/v1/{parent}/cryptoKeys",
    inputSchema: z
      .object({
        parent: resourceName,
        body: cryptoKeyBody,
        cryptoKeyId: z.string().optional().describe("Unique id within the KeyRing"),
        skipInitialVersionCreation: z.boolean().optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createCryptoKey(input.parent, input.body, {
        ...input.query,
        cryptoKeyId: input.cryptoKeyId,
        skipInitialVersionCreation: input.skipInitialVersionCreation,
      }),
  }),
  defineTool({
    name: "list_ekm_connections",
    description: "Lists the EkmConnections of a location.",
    method: "GET",
    path: "/v1/{parent}/ekmConnections",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listEkmConnections(input.parent, {
        ...input.query,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_ekm_connection",
    description: "Creates a new EkmConnection in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/ekmConnections",
    inputSchema: z
      .object({
        parent: resourceName,
        body: ekmConnectionBody,
        ekmConnectionId: z.string().optional().describe("Unique id within the location"),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createEkmConnection(input.parent, input.body, {
        ...input.query,
        ekmConnectionId: input.ekmConnectionId,
      }),
  }),
  defineTool({
    name: "list_import_jobs",
    description: "Lists the ImportJobs of a KeyRing.",
    method: "GET",
    path: "/v1/{parent}/importJobs",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listImportJobs(input.parent, {
        ...input.query,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_import_job",
    description: "Creates a new ImportJob within a KeyRing; import method is required.",
    method: "POST",
    path: "/v1/{parent}/importJobs",
    inputSchema: z
      .object({
        parent: resourceName,
        body: importJobBody,
        importJobId: z.string().optional().describe("Unique id within the KeyRing"),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createImportJob(input.parent, input.body, { ...input.query, importJobId: input.importJobId }),
  }),
  defineTool({
    name: "list_key_rings",
    description: "Lists the KeyRings of a location.",
    method: "GET",
    path: "/v1/{parent}/keyRings",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: z.number().int().positive().optional(),
        pageToken: z.string().optional(),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listKeyRings(input.parent, {
        ...input.query,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_key_ring",
    description: "Creates a new KeyRing in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/keyRings",
    inputSchema: z
      .object({
        parent: resourceName,
        body: keyRingBody,
        keyRingId: z.string().optional().describe("Unique id within the location"),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createKeyRing(input.parent, input.body, { ...input.query, keyRingId: input.keyRingId }),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        requestedPolicyVersion: z.number().int().min(0).optional().describe("Maximum policy version to return"),
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, {
        ...input.query,
        "options.requestedPolicyVersion": input.requestedPolicyVersion,
      }),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({ resource: resourceName, body: setIamPolicyBody, query: z.object(commonQuery).strict().optional() })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, input.query),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions the caller has on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName,
        body: testIamPermissionsBody,
        query: z.object(commonQuery).strict().optional(),
      })
      .strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body, input.query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CloudKmsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
