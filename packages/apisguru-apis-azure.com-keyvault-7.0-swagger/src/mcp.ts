import { z } from "zod";
import {
  ApiError,
  KeyVaultClient,
  SDK_ENDPOINTS,
  ValidationError,
  encodePathSegment,
  isPollutingKey,
  sanitizeJson,
  type EndpointSpec,
  type JsonObject,
  type ListResult,
} from "./client";
import { MAX_OBJECT_KEYS, MAX_PATH_PARAM_LENGTH, MAX_STRING_LENGTH, safeBody } from "./hardening";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Key Vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-7.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Map an OpenAPI path placeholder (`issuer-name`) to a camelCase input key. */
export function pathKey(template: string): string {
  return template.replace(/-([a-z0-9])/g, (_match: string, next: string): string => next.toUpperCase());
}

/** Convert an operation id (`wrapKey`) to a snake_case tool suffix (`wrap_key`). */
export function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

function endpoint(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Metadata describing the non-path inputs of one operation. */
export interface OperationMeta {
  readonly description: string;
  readonly query?: Record<string, z.ZodTypeAny>;
  readonly body?: z.ZodTypeAny;
}

const maxresults = z
  .number()
  .int()
  .min(1)
  .max(25)
  .optional()
  .describe("Maximum number of results to return in a page (1-25).");
const includePending = z
  .boolean()
  .optional()
  .describe("Specifies whether to include certificates which are not completely provisioned.");

const tags = z
  .record(z.string().max(MAX_STRING_LENGTH), z.string().max(MAX_STRING_LENGTH))
  .refine((value: Record<string, string>): boolean => Object.keys(value).length <= MAX_OBJECT_KEYS, {
    message: "Too many tag entries",
  })
  .describe("Application specific metadata as key-value pairs.");
const attributes = z
  .object({
    enabled: z.boolean().optional().describe("Determines whether the object is enabled."),
    exp: z.number().finite().optional().describe("Expiry date in UTC (unix time)."),
    nbf: z.number().finite().optional().describe("Not before date in UTC (unix time)."),
  })
  .strict()
  .describe("The object attributes managed by the Key Vault service.");
const keyOps = z
  .array(z.enum(["encrypt", "decrypt", "sign", "verify", "wrapKey", "unwrapKey"]))
  .describe("JSON web key operations permitted for the key.");
const alg = z
  .enum(["RSA-OAEP", "RSA-OAEP-256", "RSA1_5"])
  .describe("Algorithm identifier for the key operation.");
const signatureAlg = z
  .enum(["PS256", "PS384", "PS512", "RS256", "RS384", "RS512", "RSNULL", "ES256", "ES384", "ES512", "ES256K"])
  .describe("The signing/verification algorithm identifier.");
const base64url = z.string().min(1).max(MAX_STRING_LENGTH).describe("Base64url encoded value.");

const keyOperationsBody = z
  .object({ alg, value: base64url.describe("The value to operate on.") })
  .describe("The key operations parameters.");
const keyVerifyBody = z
  .object({
    alg: signatureAlg,
    digest: base64url.describe("The digest used for signing."),
    value: base64url.describe("The signature to be verified."),
  })
  .describe("The key verify parameters.");
const keySignBody = z
  .object({ alg: signatureAlg, value: base64url.describe("The value to sign.") })
  .describe("The key sign parameters.");
const backupBlobBody = (label: string): z.ZodTypeAny =>
  z.object({ value: z.string().max(MAX_STRING_LENGTH).describe(label) }).describe("The restore parameters.");
const kvAttributes = attributes;
const jwk = z
  .object({
    kid: z.string().max(MAX_STRING_LENGTH).optional().describe("Key identifier."),
    kty: z.enum(["EC", "EC-HSM", "RSA", "RSA-HSM", "oct"]).optional().describe("JsonWebKey key type."),
    key_ops: z.array(z.string().max(MAX_STRING_LENGTH)).optional().describe("Supported key operations."),
    n: z.string().max(MAX_STRING_LENGTH).optional().describe("RSA modulus."),
    e: z.string().max(MAX_STRING_LENGTH).optional().describe("RSA public exponent."),
    crv: z.string().max(MAX_STRING_LENGTH).optional().describe("Elliptic curve name."),
    x: z.string().max(MAX_STRING_LENGTH).optional().describe("X component of an EC public key."),
    y: z.string().max(MAX_STRING_LENGTH).optional().describe("Y component of an EC public key."),
    k: z.string().max(MAX_STRING_LENGTH).optional().describe("Symmetric key."),
  })
  .strict()
  .describe("Asymmetric or symmetric key material in JSON Web Key form.");

const restorable = (label: string): z.ZodTypeAny =>
  z.object({ value: z.string().max(MAX_STRING_LENGTH).describe(label) }).describe("The restore parameters.");

/** Per-operation metadata for the 78 operations of the Key Vault specification. */
export const OPERATION_META: Readonly<Record<string, OperationMeta>> = {
  GetCertificates: {
    description: "List certificates in a specified key vault.",
    query: { maxresults, includePending },
  },
  DeleteCertificateContacts: { description: "Delete the certificate contacts for a key vault." },
  GetCertificateContacts: { description: "List the certificate contacts for a key vault." },
  SetCertificateContacts: {
    description: "Set the certificate contacts for a key vault.",
    body: z
      .object({
        contacts: z
          .array(z.record(z.string().max(MAX_STRING_LENGTH), z.string().max(MAX_STRING_LENGTH)))
          .max(MAX_OBJECT_KEYS)
          .optional()
          .describe("The contact list."),
      })
      .strict()
      .describe("The contacts for the vault certificates."),
  },
  GetCertificateIssuers: { description: "List certificate issuers for a key vault.", query: { maxresults } },
  DeleteCertificateIssuer: { description: "Delete the specified certificate issuer." },
  GetCertificateIssuer: { description: "Read the specified certificate issuer." },
  UpdateCertificateIssuer: {
    description: "Update the specified certificate issuer.",
    body: z
      .object({
        provider: z.string().max(MAX_STRING_LENGTH).optional().describe("The issuer provider."),
        attributes: attributes.optional(),
        credentials: z.record(z.string(), z.unknown()).optional().describe("The issuer credentials."),
        org_details: z.record(z.string(), z.unknown()).optional().describe("The issuer organization details."),
      })
      .strict()
      .describe("The certificate issuer update parameters."),
  },
  SetCertificateIssuer: {
    description: "Add or update the specified certificate issuer.",
    body: z
      .object({
        provider: z.string().min(1).max(MAX_STRING_LENGTH).describe("The issuer provider."),
        attributes: attributes.optional(),
        credentials: z.record(z.string(), z.unknown()).optional().describe("The issuer credentials."),
        org_details: z.record(z.string(), z.unknown()).optional().describe("The issuer organization details."),
      })
      .strict()
      .describe("The certificate issuer set parameters."),
  },
  RestoreCertificate: {
    description: "Restore a backed up certificate and all its versions to a vault.",
    body: backupBlobBody("The backup blob associated with a certificate bundle."),
  },
  DeleteCertificate: { description: "Delete all versions of a certificate and its policy." },
  BackupCertificate: { description: "Download a backup of every version of the specified certificate." },
  CreateCertificate: {
    description: "Create a new certificate, or the first version of a certificate resource.",
    body: z
      .object({
        policy: z.record(z.string(), z.unknown()).optional().describe("The certificate policy."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The certificate create parameters."),
  },
  ImportCertificate: {
    description: "Import an existing certificate containing a private key into the vault.",
    body: z
      .object({
        value: z.string().min(1).max(MAX_STRING_LENGTH).describe("Base64 encoded certificate object to import."),
        pwd: z.string().max(MAX_STRING_LENGTH).optional().describe("Password used to encrypt the certificate."),
        policy: z.record(z.string(), z.unknown()).optional().describe("The certificate policy."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The certificate import parameters."),
  },
  DeleteCertificateOperation: { description: "Delete the creation operation of a certificate in progress." },
  GetCertificateOperation: { description: "Read the creation operation of a certificate." },
  UpdateCertificateOperation: {
    description: "Update a certificate creation operation that is already in progress.",
    body: z
      .object({ cancellation_requested: z.boolean().describe("Indicates if cancellation was requested.") })
      .strict()
      .describe("The certificate operation update parameters."),
  },
  MergeCertificate: {
    description: "Merge a certificate or certificate chain with a key pair available in the service.",
    body: z
      .object({
        x5c: z.array(z.string().max(MAX_STRING_LENGTH)).min(1).describe("The certificate chain to merge."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The certificate merge parameters."),
  },
  GetCertificatePolicy: { description: "Read the policy for a certificate." },
  UpdateCertificatePolicy: {
    description: "Set the specified members of a certificate policy.",
    body: z
      .object({
        issuer: z.record(z.string(), z.unknown()).optional().describe("Parameters for the issuer."),
        key_props: z.record(z.string(), z.unknown()).optional().describe("Properties of the key pair."),
        secret_props: z.record(z.string(), z.unknown()).optional().describe("Properties of the secret."),
        x509_props: z.record(z.string(), z.unknown()).optional().describe("Properties of the X509 component."),
        lifetime_actions: z.array(z.record(z.string(), z.unknown())).optional().describe("Lifetime actions."),
        attributes: attributes.optional(),
      })
      .strict()
      .describe("Management policy for a certificate."),
  },
  GetCertificateVersions: { description: "List the versions of a certificate.", query: { maxresults } },
  GetCertificate: { description: "Read information about a specific certificate." },
  UpdateCertificate: {
    description: "Update the attributes associated with a certificate.",
    body: z
      .object({
        attributes: attributes.optional(),
        tags: tags.optional(),
        policy: z.record(z.string(), z.unknown()).optional(),
      })
      .strict()
      .describe("The certificate update parameters."),
  },
  GetDeletedCertificates: {
    description: "List deleted certificates in the vault available for recovery.",
    query: { maxresults, includePending },
  },
  PurgeDeletedCertificate: { description: "Permanently delete the specified deleted certificate." },
  GetDeletedCertificate: { description: "Read the specified deleted certificate." },
  RecoverDeletedCertificate: { description: "Recover the deleted certificate back to its current version." },
  GetDeletedKeys: { description: "List deleted keys in the vault.", query: { maxresults } },
  PurgeDeletedKey: { description: "Permanently delete the specified key." },
  GetDeletedKey: { description: "Read the public part of a deleted key." },
  RecoverDeletedKey: { description: "Recover the deleted key to its latest version." },
  GetDeletedSecrets: { description: "List deleted secrets for the vault.", query: { maxresults } },
  PurgeDeletedSecret: { description: "Permanently delete the specified secret." },
  GetDeletedSecret: { description: "Read the specified deleted secret." },
  RecoverDeletedSecret: { description: "Recover the deleted secret to the latest version." },
  GetDeletedStorageAccounts: { description: "List deleted storage accounts for the vault.", query: { maxresults } },
  PurgeDeletedStorageAccount: { description: "Permanently delete the specified storage account." },
  GetDeletedStorageAccount: { description: "Read the specified deleted storage account." },
  RecoverDeletedStorageAccount: { description: "Recover the deleted storage account." },
  GetDeletedSasDefinitions: { description: "List deleted SAS definitions for a storage account.", query: { maxresults } },
  GetDeletedSasDefinition: { description: "Read the specified deleted SAS definition." },
  RecoverDeletedSasDefinition: { description: "Recover the deleted SAS definition." },
  GetKeys: { description: "List keys in the vault.", query: { maxresults } },
  RestoreKey: {
    description: "Restore a backed up key to the vault.",
    body: restorable("The backup blob associated with a key bundle."),
  },
  DeleteKey: { description: "Delete a key of any type from storage in the vault." },
  ImportKey: {
    description: "Import an externally created key and return its parameters and attributes.",
    body: z
      .object({
        key: jwk,
        Hsm: z.boolean().optional().describe("Whether to import as a hardware key (HSM) or software key."),
        attributes: kvAttributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The key import parameters."),
  },
  BackupKey: { description: "Download a backup of the specified key." },
  CreateKey: {
    description: "Create a new key and return its parameters and attributes.",
    body: z
      .object({
        kty: z.enum(["EC", "EC-HSM", "RSA", "RSA-HSM", "oct"]).describe("The type of key to create."),
        key_size: z.number().int().finite().optional().describe("The key size in bits."),
        crv: z.enum(["P-256", "P-384", "P-521", "P-256K"]).optional().describe("Elliptic curve name."),
        key_ops: keyOps.optional(),
        attributes: kvAttributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The key create parameters."),
  },
  GetKeyVersions: { description: "List individual key versions sharing a key name.", query: { maxresults } },
  GetKey: { description: "Read the public part of a stored key." },
  UpdateKey: {
    description: "Change the specified attributes of a stored key.",
    body: z
      .object({ attributes: kvAttributes.optional(), key_ops: keyOps.optional(), tags: tags.optional() })
      .strict()
      .describe("The key update parameters."),
  },
  decrypt: { description: "Decrypt a single block of encrypted data.", body: keyOperationsBody },
  encrypt: { description: "Encrypt an arbitrary sequence of bytes with a stored key.", body: keyOperationsBody },
  sign: { description: "Create a signature from a digest using the specified key.", body: keySignBody },
  unwrapKey: { description: "Unwrap a symmetric key with the key that wrapped it.", body: keyOperationsBody },
  verify: { description: "Verify a signature using a specified key.", body: keyVerifyBody },
  wrapKey: { description: "Wrap a symmetric key using a specified key.", body: keyOperationsBody },
  GetSecrets: { description: "List secrets in the vault.", query: { maxresults } },
  RestoreSecret: {
    description: "Restore a backed up secret and all its versions to the vault.",
    body: restorable("The backup blob associated with a secret bundle."),
  },
  DeleteSecret: { description: "Delete a secret from the vault." },
  SetSecret: {
    description: "Add a secret to the vault, or create a new version of it.",
    body: z
      .object({
        value: z.string().max(MAX_STRING_LENGTH).describe("The value of the secret."),
        tags: tags.optional(),
        contentType: z.string().max(MAX_STRING_LENGTH).optional().describe("Type of the secret value."),
        attributes: kvAttributes.optional(),
      })
      .strict()
      .describe("The secret set parameters."),
  },
  BackupSecret: { description: "Download a backup of every version of the specified secret." },
  GetSecretVersions: { description: "List all versions of the specified secret.", query: { maxresults } },
  GetSecret: { description: "Read the specified secret from the vault." },
  UpdateSecret: {
    description: "Update the attributes associated with a specified secret.",
    body: z
      .object({
        contentType: z.string().max(MAX_STRING_LENGTH).optional().describe("Type of the secret value."),
        attributes: kvAttributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The secret update parameters."),
  },
  GetStorageAccounts: { description: "List storage accounts managed by the vault.", query: { maxresults } },
  RestoreStorageAccount: {
    description: "Restore a backed up storage account to the vault.",
    body: restorable("The backup blob associated with a storage account bundle."),
  },
  DeleteStorageAccount: { description: "Delete a storage account." },
  GetStorageAccount: { description: "Read information about a storage account." },
  UpdateStorageAccount: {
    description: "Update the attributes of a storage account.",
    body: z
      .object({
        activeKeyName: z.string().max(MAX_STRING_LENGTH).optional().describe("The active storage key name."),
        autoRegenerateKey: z.boolean().optional().describe("Whether key vault should regenerate the key."),
        regenerationPeriod: z.string().max(MAX_STRING_LENGTH).optional().describe("ISO 8601 period."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The storage account update parameters."),
  },
  SetStorageAccount: {
    description: "Create or update a storage account.",
    body: z
      .object({
        resourceId: z.string().min(1).max(MAX_STRING_LENGTH).describe("The resource id of the storage account."),
        activeKeyName: z.string().min(1).max(MAX_STRING_LENGTH).describe("The current active key name."),
        autoRegenerateKey: z.boolean().describe("Whether key vault should regenerate the key."),
        regenerationPeriod: z.string().max(MAX_STRING_LENGTH).optional().describe("ISO 8601 period."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The storage account create parameters."),
  },
  BackupStorageAccount: { description: "Download a backup of the specified storage account." },
  RegenerateStorageAccountKey: {
    description: "Regenerate the specified key value for a storage account.",
    body: z
      .object({ keyName: z.string().min(1).max(MAX_STRING_LENGTH).describe("The key name to regenerate.") })
      .strict()
      .describe("The storage account key regenerate parameters."),
  },
  GetSasDefinitions: { description: "List SAS definitions for a storage account.", query: { maxresults } },
  DeleteSasDefinition: { description: "Delete a SAS definition from a storage account." },
  GetSasDefinition: { description: "Read information about a SAS definition." },
  UpdateSasDefinition: {
    description: "Update the attributes of a SAS definition.",
    body: z
      .object({
        templateUri: z.string().max(MAX_STRING_LENGTH).optional().describe("The SAS definition token template."),
        sasType: z.enum(["account", "service"]).optional().describe("The type of SAS token."),
        validityPeriod: z.string().max(MAX_STRING_LENGTH).optional().describe("The validity period."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The SAS definition update parameters."),
  },
  SetSasDefinition: {
    description: "Create or update a SAS definition for a storage account.",
    body: z
      .object({
        templateUri: z.string().min(1).max(MAX_STRING_LENGTH).describe("The SAS definition token template."),
        sasType: z.enum(["account", "service"]).describe("The type of SAS token the definition creates."),
        validityPeriod: z.string().min(1).max(MAX_STRING_LENGTH).describe("The validity period of SAS tokens."),
        attributes: attributes.optional(),
        tags: tags.optional(),
      })
      .strict()
      .describe("The SAS definition create parameters."),
  },
};

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(operationId: string): z.ZodTypeAny {
  const spec = endpoint(operationId);
  const meta = OPERATION_META[operationId];
  if (!meta) {
    throw new Error(`Missing operation metadata: ${operationId}`);
  }
  const shape: z.ZodRawShape = {};
  for (const match of spec.path.matchAll(/\{([^}]+)\}/g)) {
    const template = match[1] ?? "";
    shape[pathKey(template)] = z
      .string()
      .min(1)
      .max(MAX_PATH_PARAM_LENGTH)
      .refine((value: string): boolean => !/[\u0000-\u001f\u007f\\]/.test(value), {
        message: `Illegal characters in path parameter ${template}`,
      })
      .describe(`Path parameter ${template}.`);
  }
  for (const [name, schema] of Object.entries(meta.query ?? {})) {
    shape[name] = schema;
  }
  if (meta.body) {
    shape.body = meta.body;
  }
  return z
    .object(shape)
    .strict()
    .refine((value: Record<string, unknown>): boolean => Object.keys(value).every((key) => !isPollutingKey(key)), {
      message: "Prototype pollution blocked",
    })
    .describe(`${meta.description} (${spec.method} ${spec.path})`);
}

/** Resolve the request path for an operation from validated input. */
export function resolvePath(spec: EndpointSpec, input: Record<string, unknown>): string {
  return spec.path.replace(/\{([^}]+)\}/g, (_match: string, template: string): string => {
    const value = input[pathKey(template)];
    if (value === undefined) {
      throw new ValidationError(`Missing path parameter: ${template}`);
    }
    return encodePathSegment(String(value));
  });
}

/** Collect the query-string parameters of an operation from validated input. */
export function resolveQuery(
  operationId: string,
  input: Record<string, unknown>
): Record<string, string | number | boolean> {
  const meta = OPERATION_META[operationId];
  const query: Record<string, string | number | boolean> = {};
  for (const name of Object.keys(meta?.query ?? {})) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KeyVaultClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec): McpTool => {
    const meta = OPERATION_META[spec.operationId];
    const inputSchema = buildInputSchema(spec.operationId);
    return {
      name: `keyvault_${snakeCase(spec.operationId)}`,
      description: meta?.description ?? spec.operationId,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new ValidationError(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const data = sanitizeJson(parsed.data) as Record<string, unknown>;
        try {
          const result = await client.request(spec.operationId, {
            path: Object.fromEntries(
              [...spec.path.matchAll(/\{([^}]+)\}/g)].map((match) => [
                match[1] ?? "",
                String(data[pathKey(match[1] ?? "")]),
              ])
            ),
            query: resolveQuery(spec.operationId, data),
            body: data["body"],
          });
          return textResult(result as JsonObject);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KeyVaultClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KeyVaultClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultClient());

/** List-result schema shared by the paged Key Vault responses. */
export const listResultSchema: z.ZodType<ListResult<unknown>> = z
  .object({
    value: z.array(z.unknown()).optional().describe("The items of the current page."),
    nextLink: z.string().max(MAX_STRING_LENGTH).optional().describe("URL of the next page."),
  })
  .strict();

/** Path parameter schema shared by every generated MCP tool. */
export const pathParamSchema = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .refine((value: string): boolean => !/[\u0000-\u001f\u007f\\]/.test(value), {
    message: "Path parameter contains illegal characters",
  });

/** True when a parsed MCP input carries no prototype-polluting keys. */
export function hasSafeKeys(value: Record<string, unknown>): boolean {
  return Object.keys(value).every((key) => !isPollutingKey(key));
}
