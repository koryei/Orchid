/**
 * Semantic MCP server for the AWS Payment Cryptography Control Plane
 * (2021-09-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OPERATION_IDS,
  PaymentCryptographyClient,
  targetPath,
  type JsonObject,
  type PaymentCryptographyOperation,
} from "./client";

const KEY_IDENTIFIER = z
  .string()
  .min(7)
  .max(322)
  .describe("Key ARN, key ARN alias, alias name or alias ARN of the key.");
const ALIAS_NAME = z
  .string()
  .min(7)
  .max(256)
  .regex(/^alias\/[a-zA-Z0-9/_-]+$/)
  .describe("Friendly name beginning with alias/, for example alias/ExampleAlias.");
const KEY_ARN = z
  .string()
  .min(70)
  .max(150)
  .describe("Amazon Resource Name of a key.");
const OPTIONAL_KEY_ARN = KEY_ARN.optional();
const RESOURCE_ARN = z
  .string()
  .min(70)
  .max(150)
  .describe("Amazon Resource Name of the key whose tags are accessed.");
const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of items to return, between 1 and 100.");
const NEXT_TOKEN = z
  .string()
  .min(1)
  .max(8192)
  .optional()
  .describe("Pagination token from a previous truncated response.");
const TAG = z.object({
  Key: z.string().min(1).max(128).describe("Tag key."),
  Value: z.string().max(256).optional().describe("Tag value; may be empty."),
});
const TAGS = z.array(TAG).max(200).describe("One or more tags.");
const TAG_KEYS = z.array(z.string().min(1).max(128)).max(200).describe("Keys of the tags to delete.");
const CERTIFICATE = z
  .string()
  .min(1)
  .max(32768)
  .describe("PEM encoded certificate.");
const KEY_ALGORITHM = z
  .enum(["TDES_2KEY", "TDES_3KEY", "AES_128", "AES_192", "AES_256", "RSA_2048", "RSA_3072", "RSA_4096"])
  .describe("Algorithm of the key.");
const KEY_MATERIAL_TYPE = z
  .enum([
    "TR34_KEY_BLOCK",
    "TR31_KEY_BLOCK",
    "ROOT_PUBLIC_KEY_CERTIFICATE",
    "TRUSTED_PUBLIC_KEY_CERTIFICATE",
  ])
  .describe("Key block or certificate format used during key exchange.");
const KEY_CHECK_VALUE_ALGORITHM = z
  .enum(["CMAC", "ANSI_X9_24"])
  .optional()
  .describe("Algorithm used to calculate the key check value.");
const KEY_STATE = z
  .enum(["CREATE_IN_PROGRESS", "CREATE_COMPLETE", "DELETE_PENDING", "DELETE_COMPLETE"])
  .optional()
  .describe("Only list keys in this state.");
const TR34_FORMAT = z.enum(["X9_TR34_2012"]).describe("TR-34 key block format.");
const RANDOM_NONCE = z
  .string()
  .length(16)
  .regex(/^[0-9A-F]+$/)
  .optional()
  .describe("16 hexadecimal characters unique to a two-pass TR-34 key block.");
const MODES_OF_USE = z
  .object({
    Decrypt: z.boolean().optional(),
    DeriveKey: z.boolean().optional(),
    Encrypt: z.boolean().optional(),
    Generate: z.boolean().optional(),
    NoRestrictions: z.boolean().optional(),
    Sign: z.boolean().optional(),
    Unwrap: z.boolean().optional(),
    Verify: z.boolean().optional(),
    Wrap: z.boolean().optional(),
  })
  .describe("Cryptographic operations permitted with the key.");
const KEY_ATTRIBUTES = z
  .object({
    KeyAlgorithm: KEY_ALGORITHM,
    KeyClass: z
      .enum(["SYMMETRIC_KEY", "ASYMMETRIC_KEY_PAIR", "PRIVATE_KEY", "PUBLIC_KEY"])
      .describe("Class of the key."),
    KeyModesOfUse: MODES_OF_USE,
    KeyUsage: z
      .string()
      .min(1)
      .describe("TR-31 key usage, for example TR31_K0_KEY_ENCRYPTION_KEY."),
  })
  .describe("Immutable role, algorithm and permitted operations of the key.");
const EXPORT_KEY_MATERIAL = z
  .object({
    Tr31KeyBlock: z
      .object({
        WrappingKeyIdentifier: KEY_IDENTIFIER.describe("Wrapping key used for the TR-31 block."),
      })
      .optional()
      .describe("TR-31 key block export parameters."),
    Tr34KeyBlock: z
      .object({
        CertificateAuthorityPublicKeyIdentifier: KEY_IDENTIFIER,
        ExportToken: z.string().min(1).describe("Export token from GetParametersForExport."),
        KeyBlockFormat: TR34_FORMAT,
        RandomNonce: RANDOM_NONCE,
        WrappingKeyCertificate: CERTIFICATE.describe("Certificate that wraps the exported key."),
      })
      .optional()
      .describe("TR-34 key block export parameters."),
  })
  .describe("Key block format used to export the key material.");
const IMPORT_KEY_MATERIAL = z
  .object({
    RootCertificatePublicKey: z
      .object({
        KeyAttributes: KEY_ATTRIBUTES,
        PublicKeyCertificate: CERTIFICATE,
      })
      .optional()
      .describe("Root public key certificate import parameters."),
    Tr31KeyBlock: z
      .object({
        WrappedKeyBlock: z.string().min(56).max(9984).describe("TR-31 wrapped key block."),
        WrappingKeyIdentifier: KEY_IDENTIFIER.describe("Key that unwraps the TR-31 block."),
      })
      .optional()
      .describe("TR-31 key block import parameters."),
    Tr34KeyBlock: z
      .object({
        CertificateAuthorityPublicKeyIdentifier: KEY_IDENTIFIER,
        ImportToken: z.string().min(1).describe("Import token from GetParametersForImport."),
        KeyBlockFormat: TR34_FORMAT,
        RandomNonce: RANDOM_NONCE,
        SigningKeyCertificate: CERTIFICATE,
        WrappedKeyBlock: z.string().min(2).max(4096).describe("TR-34 wrapped key block."),
      })
      .optional()
      .describe("TR-34 key block import parameters."),
    TrustedCertificatePublicKey: z
      .object({
        CertificateAuthorityPublicKeyIdentifier: KEY_IDENTIFIER,
        KeyAttributes: KEY_ATTRIBUTES,
        PublicKeyCertificate: CERTIFICATE,
      })
      .optional()
      .describe("Trusted public key certificate import parameters."),
  })
  .describe("Key material or certificate to import.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PaymentCryptographyClient) => Promise<unknown>;
}

interface ToolMeta {
  readonly summary: string;
  readonly shape: z.ZodRawShape;
}

const OPERATION_META: Record<PaymentCryptographyOperation, ToolMeta> = {
  CreateAlias: {
    summary: "Creates an alias, or friendly name, for a key.",
    shape: { aliasName: ALIAS_NAME, keyArn: OPTIONAL_KEY_ARN },
  },
  CreateKey: {
    summary: "Creates an Amazon Web Services Payment Cryptography key.",
    shape: {
      enabled: z.boolean().optional().describe("Whether the key is enabled on creation."),
      exportable: z.boolean().describe("Whether the key is exportable from the service."),
      keyAttributes: KEY_ATTRIBUTES,
      keyCheckValueAlgorithm: KEY_CHECK_VALUE_ALGORITHM,
      tags: TAGS.optional(),
    },
  },
  DeleteAlias: {
    summary: "Deletes an alias without affecting the underlying key.",
    shape: { aliasName: ALIAS_NAME },
  },
  DeleteKey: {
    summary: "Deletes the key material and metadata of a key.",
    shape: {
      deleteKeyInDays: z
        .number()
        .int()
        .min(3)
        .max(180)
        .optional()
        .describe("Waiting period before deletion, from 3 to 180 days."),
      keyIdentifier: KEY_IDENTIFIER,
    },
  },
  ExportKey: {
    summary: "Exports a key using the TR-34 or TR-31 key export standard.",
    shape: { exportKeyIdentifier: KEY_IDENTIFIER, keyMaterial: EXPORT_KEY_MATERIAL },
  },
  GetAlias: {
    summary: "Gets the key associated with an alias.",
    shape: { aliasName: ALIAS_NAME },
  },
  GetKey: {
    summary: "Gets the key material and metadata for a key.",
    shape: { keyIdentifier: KEY_IDENTIFIER },
  },
  GetParametersForExport: {
    summary: "Gets the export token and signing key certificate for a TR-34 export.",
    shape: {
      keyMaterialType: KEY_MATERIAL_TYPE,
      signingKeyAlgorithm: KEY_ALGORITHM.describe("Signing key algorithm; only RSA_2048 is allowed."),
    },
  },
  GetParametersForImport: {
    summary: "Gets the import token and wrapping key certificate for a TR-34 import.",
    shape: {
      keyMaterialType: KEY_MATERIAL_TYPE,
      wrappingKeyAlgorithm: KEY_ALGORITHM.describe("Wrapping key algorithm; only RSA_2048 is allowed."),
    },
  },
  GetPublicKeyCertificate: {
    summary: "Gets the public key certificate of an asymmetric key pair.",
    shape: { keyIdentifier: KEY_IDENTIFIER },
  },
  ImportKey: {
    summary: "Imports keys and public key certificates into the service.",
    shape: {
      enabled: z.boolean().optional().describe("Whether the imported key is enabled."),
      keyCheckValueAlgorithm: KEY_CHECK_VALUE_ALGORITHM,
      keyMaterial: IMPORT_KEY_MATERIAL,
      tags: TAGS.optional(),
    },
  },
  ListAliases: {
    summary: "Lists the aliases in the caller's account and Region.",
    shape: { maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
  },
  ListKeys: {
    summary: "Lists the keys in the caller's account and Region.",
    shape: { keyState: KEY_STATE, maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN },
  },
  ListTagsForResource: {
    summary: "Lists the tags for a resource.",
    shape: { maxResults: MAX_RESULTS, nextToken: NEXT_TOKEN, resourceArn: RESOURCE_ARN },
  },
  RestoreKey: {
    summary: "Cancels a scheduled key deletion during the waiting period.",
    shape: { keyIdentifier: KEY_IDENTIFIER },
  },
  StartKeyUsage: {
    summary: "Enables a key for cryptographic operations.",
    shape: { keyIdentifier: KEY_IDENTIFIER },
  },
  StopKeyUsage: {
    summary: "Disables a key, making it inactive for cryptographic operations.",
    shape: { keyIdentifier: KEY_IDENTIFIER },
  },
  TagResource: {
    summary: "Adds or edits tags on a key.",
    shape: { resourceArn: RESOURCE_ARN, tags: TAGS },
  },
  UntagResource: {
    summary: "Deletes tags from a key.",
    shape: { resourceArn: RESOURCE_ARN, tagKeys: TAG_KEYS },
  },
  UpdateAlias: {
    summary: "Associates an existing alias with a different key.",
    shape: { aliasName: ALIAS_NAME, keyArn: OPTIONAL_KEY_ARN },
  },
};

/** Converts camelCase tool input into the PascalCase service JSON body. */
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

function toInput<T>(body: JsonObject): T {
  return body as unknown as T;
}

type JsonCall = (client: PaymentCryptographyClient, body: JsonObject) => Promise<unknown>;

const OPERATION_CALLS: Record<PaymentCryptographyOperation, JsonCall> = {
  CreateAlias: (c, b) => c.createAlias(toInput(b)),
  CreateKey: (c, b) => c.createKey(toInput(b)),
  DeleteAlias: (c, b) => c.deleteAlias(toInput(b)),
  DeleteKey: (c, b) => c.deleteKey(toInput(b)),
  ExportKey: (c, b) => c.exportKey(toInput(b)),
  GetAlias: (c, b) => c.getAlias(toInput(b)),
  GetKey: (c, b) => c.getKey(toInput(b)),
  GetParametersForExport: (c, b) => c.getParametersForExport(toInput(b)),
  GetParametersForImport: (c, b) => c.getParametersForImport(toInput(b)),
  GetPublicKeyCertificate: (c, b) => c.getPublicKeyCertificate(toInput(b)),
  ImportKey: (c, b) => c.importKey(toInput(b)),
  ListAliases: (c, b) => c.listAliases(toInput(b)),
  ListKeys: (c, b) => c.listKeys(toInput(b)),
  ListTagsForResource: (c, b) => c.listTagsForResource(toInput(b)),
  RestoreKey: (c, b) => c.restoreKey(toInput(b)),
  StartKeyUsage: (c, b) => c.startKeyUsage(toInput(b)),
  StopKeyUsage: (c, b) => c.stopKeyUsage(toInput(b)),
  TagResource: (c, b) => c.tagResource(toInput(b)),
  UntagResource: (c, b) => c.untagResource(toInput(b)),
  UpdateAlias: (c, b) => c.updateAlias(toInput(b)),
};

let sharedClient: PaymentCryptographyClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PaymentCryptographyClient {
  if (sharedClient === null) {
    sharedClient = new PaymentCryptographyClient();
  }
  return sharedClient;
}

function buildTool(operationId: PaymentCryptographyOperation): McpTool {
  const meta = OPERATION_META[operationId];
  const schema = z.object(meta.shape).strict();
  return {
    name: operationId,
    description: `${meta.summary} Calls POST ${targetPath(operationId)}.`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema: schema,
    handler: (input: unknown, client?: PaymentCryptographyClient): Promise<unknown> => {
      const parsed = schema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return OPERATION_CALLS[operationId](active, toRequestBody(parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: ReadonlyArray<McpTool> = OPERATION_IDS.map(buildTool);

/** Returns the tool registered under `name`, if present. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: PaymentCryptographyClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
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
