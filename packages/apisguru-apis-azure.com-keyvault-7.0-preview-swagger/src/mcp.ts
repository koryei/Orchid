import { z } from "zod";
import { ApiError, KeyVaultClient, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Key Vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams?: readonly string[];
  readonly query?: Readonly<Record<string, z.ZodTypeAny>>;
  readonly body?: z.ZodTypeAny;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-7.0-preview-swagger";
const SERVER_VERSION = "0.0.1";

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const MAX_PATH_PARAM_LENGTH = 127;
const MAX_BODY_DEPTH = 32;
const MAX_BODY_NODES = 10_000;
const MAX_BODY_STRING_LENGTH = 1_000_000;

/**
 * Linear-time (no regex over user input) path-parameter screen: rejects
 * traversal sequences, encoded separators, absolute/protocol-relative
 * segments, control characters and over-long values, so no input can trigger
 * catastrophic backtracking or escape the endpoint template.
 */
function hasUnsafePathChars(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_PARAM_LENGTH) {
    return true;
  }
  let previous = "";
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
    if (char === "/" || char === "\\" || char === ":" || char === "%") {
      return true;
    }
    if (char === "." && previous === ".") {
      return true;
    }
    previous = char;
  }
  return false;
}

/** Strict, bounded schema for a single path parameter. */
function pathParam(name: string): z.ZodType<string> {
  return z
    .string()
    .max(MAX_PATH_PARAM_LENGTH)
    .refine((value) => !hasUnsafePathChars(value), {
      message: `Path parameter "${name}" contains unsafe traversal or separator characters`,
    })
    .describe(`Path parameter "${name}"`);
}

/** Iteratively (stack-based, depth-bounded) validate an untrusted JSON value. */
function isSafeStructure(value: unknown): boolean {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES || item.depth > MAX_BODY_DEPTH) {
      return false;
    }
    const current = item.value;
    if (typeof current === "string" && current.length > MAX_BODY_STRING_LENGTH) {
      return false;
    }
    if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (DANGEROUS_KEYS.has(key)) {
          return false;
        }
        stack.push({ value: record[key], depth: item.depth + 1 });
      }
    }
  }
  return true;
}

/**
 * JSON body schema validated on the RAW input before Zod copies anything, so a
 * `__proto__` / `constructor.prototype` payload can never pollute a parsed object.
 */
const jsonBody = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
      return;
    }
    if (!isSafeStructure(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "body exceeds structural limits or contains prototype-polluting keys",
      });
    }
  })
  .transform((value) => value as Record<string, unknown>)
  .describe("JSON request body");

const maxResults = z
  .number()
  .int()
  .min(1)
  .max(25)
  .optional()
  .describe("Maximum number of results to return in a page");
const includePending = z.boolean().optional().describe("Include objects that are not completely provisioned");
const keyOpsBody = z
  .object({
    alg: z.string().min(1).max(64).describe("Algorithm identifier"),
    value: z.string().min(1).max(MAX_BODY_STRING_LENGTH).describe("Base64url payload"),
  })
  .strict()
  .describe("Key operation parameters");
const verifyBody = z
  .object({
    alg: z.string().min(1).max(64).describe("Signature algorithm"),
    digest: z.string().min(1).max(MAX_BODY_STRING_LENGTH).describe("Base64url digest that was signed"),
    value: z.string().min(1).max(MAX_BODY_STRING_LENGTH).describe("Base64url signature to verify"),
  })
  .strict()
  .describe("Key verify parameters");

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function def(
  method: string,
  path: string,
  operationId: string,
  description: string,
  options: Omit<ToolDef, "name" | "description" | "method" | "path" | "operationId"> = {}
): ToolDef {
  return { name: toolName(operationId), description, method, path, operationId, ...options };
}

const CERT = "certificate-name";
const KEY = "key-name";
const KEY_VERSION = "key-version";
const SECRET = "secret-name";
const SECRET_VERSION = "secret-version";
const STORAGE = "storage-account-name";
const SAS = "sas-definition-name";
const ISSUER = "issuer-name";

/** Every operation of the OpenAPI document, in spec order. */
const TOOL_DEFS: readonly ToolDef[] = [
  def("GET", "/certificates", "GetCertificates", "List certificates in the vault", { query: { maxresults: maxResults, includePending } }),
  def("DELETE", "/certificates/contacts", "DeleteCertificateContacts", "Delete the certificate contacts"),
  def("GET", "/certificates/contacts", "GetCertificateContacts", "Get the certificate contacts"),
  def("PUT", "/certificates/contacts", "SetCertificateContacts", "Set the certificate contacts", { body: jsonBody }),
  def("GET", "/certificates/issuers", "GetCertificateIssuers", "List certificate issuers", { query: { maxresults: maxResults } }),
  def("DELETE", "/certificates/issuers/{issuer-name}", "DeleteCertificateIssuer", "Delete a certificate issuer", { pathParams: [ISSUER] }),
  def("GET", "/certificates/issuers/{issuer-name}", "GetCertificateIssuer", "Get a certificate issuer", { pathParams: [ISSUER] }),
  def("PATCH", "/certificates/issuers/{issuer-name}", "UpdateCertificateIssuer", "Update a certificate issuer", { pathParams: [ISSUER], body: jsonBody }),
  def("PUT", "/certificates/issuers/{issuer-name}", "SetCertificateIssuer", "Set a certificate issuer", { pathParams: [ISSUER], body: jsonBody }),
  def("POST", "/certificates/restore", "RestoreCertificate", "Restore a backed up certificate", { body: jsonBody }),
  def("DELETE", "/certificates/{certificate-name}", "DeleteCertificate", "Delete all versions of a certificate", { pathParams: [CERT] }),
  def("POST", "/certificates/{certificate-name}/backup", "BackupCertificate", "Back up a certificate", { pathParams: [CERT] }),
  def("POST", "/certificates/{certificate-name}/create", "CreateCertificate", "Create a new certificate", { pathParams: [CERT], body: jsonBody }),
  def("POST", "/certificates/{certificate-name}/import", "ImportCertificate", "Import a certificate", { pathParams: [CERT], body: jsonBody }),
  def("DELETE", "/certificates/{certificate-name}/pending", "DeleteCertificateOperation", "Delete a pending certificate operation", { pathParams: [CERT] }),
  def("GET", "/certificates/{certificate-name}/pending", "GetCertificateOperation", "Get a pending certificate operation", { pathParams: [CERT] }),
  def("PATCH", "/certificates/{certificate-name}/pending", "UpdateCertificateOperation", "Update a pending certificate operation", { pathParams: [CERT], body: jsonBody }),
  def("POST", "/certificates/{certificate-name}/pending/merge", "MergeCertificate", "Merge a certificate chain with a key pair", { pathParams: [CERT], body: jsonBody }),
  def("GET", "/certificates/{certificate-name}/policy", "GetCertificatePolicy", "Get a certificate policy", { pathParams: [CERT] }),
  def("PATCH", "/certificates/{certificate-name}/policy", "UpdateCertificatePolicy", "Update a certificate policy", { pathParams: [CERT], body: jsonBody }),
  def("GET", "/certificates/{certificate-name}/versions", "GetCertificateVersions", "List certificate versions", { pathParams: [CERT], query: { maxresults: maxResults } }),
  def("GET", "/certificates/{certificate-name}/{certificate-version}", "GetCertificate", "Get a certificate version", { pathParams: [CERT, "certificate-version"] }),
  def("PATCH", "/certificates/{certificate-name}/{certificate-version}", "UpdateCertificate", "Update a certificate", { pathParams: [CERT, "certificate-version"], body: jsonBody }),
  def("GET", "/deletedcertificates", "GetDeletedCertificates", "List deleted certificates", { query: { maxresults: maxResults, includePending } }),
  def("DELETE", "/deletedcertificates/{certificate-name}", "PurgeDeletedCertificate", "Permanently delete a deleted certificate", { pathParams: [CERT] }),
  def("GET", "/deletedcertificates/{certificate-name}", "GetDeletedCertificate", "Get a deleted certificate", { pathParams: [CERT] }),
  def("POST", "/deletedcertificates/{certificate-name}/recover", "RecoverDeletedCertificate", "Recover a deleted certificate", { pathParams: [CERT] }),
  def("GET", "/deletedkeys", "GetDeletedKeys", "List deleted keys", { query: { maxresults: maxResults } }),
  def("DELETE", "/deletedkeys/{key-name}", "PurgeDeletedKey", "Permanently delete a deleted key", { pathParams: [KEY] }),
  def("GET", "/deletedkeys/{key-name}", "GetDeletedKey", "Get a deleted key", { pathParams: [KEY] }),
  def("POST", "/deletedkeys/{key-name}/recover", "RecoverDeletedKey", "Recover a deleted key", { pathParams: [KEY] }),
  def("GET", "/deletedsecrets", "GetDeletedSecrets", "List deleted secrets", { query: { maxresults: maxResults } }),
  def("DELETE", "/deletedsecrets/{secret-name}", "PurgeDeletedSecret", "Permanently delete a deleted secret", { pathParams: [SECRET] }),
  def("GET", "/deletedsecrets/{secret-name}", "GetDeletedSecret", "Get a deleted secret", { pathParams: [SECRET] }),
  def("POST", "/deletedsecrets/{secret-name}/recover", "RecoverDeletedSecret", "Recover a deleted secret", { pathParams: [SECRET] }),
  def("GET", "/deletedstorage", "GetDeletedStorageAccounts", "List deleted storage accounts", { query: { maxresults: maxResults } }),
  def("DELETE", "/deletedstorage/{storage-account-name}", "PurgeDeletedStorageAccount", "Permanently delete a deleted storage account", { pathParams: [STORAGE] }),
  def("GET", "/deletedstorage/{storage-account-name}", "GetDeletedStorageAccount", "Get a deleted storage account", { pathParams: [STORAGE] }),
  def("POST", "/deletedstorage/{storage-account-name}/recover", "RecoverDeletedStorageAccount", "Recover a deleted storage account", { pathParams: [STORAGE] }),
  def("GET", "/deletedstorage/{storage-account-name}/sas", "GetDeletedSasDefinitions", "List deleted SAS definitions", { pathParams: [STORAGE], query: { maxresults: maxResults } }),
  def("GET", "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}", "GetDeletedSasDefinition", "Get a deleted SAS definition", { pathParams: [STORAGE, SAS] }),
  def("POST", "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}/recover", "RecoverDeletedSasDefinition", "Recover a deleted SAS definition", { pathParams: [STORAGE, SAS] }),
  def("GET", "/keys", "GetKeys", "List keys in the vault", { query: { maxresults: maxResults } }),
  def("POST", "/keys/restore", "RestoreKey", "Restore a backed up key", { body: jsonBody }),
  def("DELETE", "/keys/{key-name}", "DeleteKey", "Delete a key", { pathParams: [KEY] }),
  def("PUT", "/keys/{key-name}", "ImportKey", "Import a key", { pathParams: [KEY], body: jsonBody }),
  def("POST", "/keys/{key-name}/backup", "BackupKey", "Back up a key", { pathParams: [KEY] }),
  def("POST", "/keys/{key-name}/create", "CreateKey", "Create a key", { pathParams: [KEY], body: jsonBody }),
  def("GET", "/keys/{key-name}/versions", "GetKeyVersions", "List key versions", { pathParams: [KEY], query: { maxresults: maxResults } }),
  def("GET", "/keys/{key-name}/{key-version}", "GetKey", "Get a key version", { pathParams: [KEY, KEY_VERSION] }),
  def("PATCH", "/keys/{key-name}/{key-version}", "UpdateKey", "Update key attributes", { pathParams: [KEY, KEY_VERSION], body: jsonBody }),
  def("POST", "/keys/{key-name}/{key-version}/decrypt", "decrypt", "Decrypt a block of ciphertext", { pathParams: [KEY, KEY_VERSION], body: keyOpsBody }),
  def("POST", "/keys/{key-name}/{key-version}/encrypt", "encrypt", "Encrypt a block of plaintext", { pathParams: [KEY, KEY_VERSION], body: keyOpsBody }),
  def("POST", "/keys/{key-name}/{key-version}/sign", "sign", "Create a signature from a digest", { pathParams: [KEY, KEY_VERSION], body: keyOpsBody }),
  def("POST", "/keys/{key-name}/{key-version}/unwrapkey", "unwrapKey", "Unwrap a symmetric key", { pathParams: [KEY, KEY_VERSION], body: keyOpsBody }),
  def("POST", "/keys/{key-name}/{key-version}/verify", "verify", "Verify a signature", { pathParams: [KEY, KEY_VERSION], body: verifyBody }),
  def("POST", "/keys/{key-name}/{key-version}/wrapkey", "wrapKey", "Wrap a symmetric key", { pathParams: [KEY, KEY_VERSION], body: keyOpsBody }),
  def("GET", "/secrets", "GetSecrets", "List secrets in the vault", { query: { maxresults: maxResults } }),
  def("POST", "/secrets/restore", "RestoreSecret", "Restore a backed up secret", { body: jsonBody }),
  def("DELETE", "/secrets/{secret-name}", "DeleteSecret", "Delete a secret", { pathParams: [SECRET] }),
  def("PUT", "/secrets/{secret-name}", "SetSecret", "Set a secret value", { pathParams: [SECRET], body: jsonBody }),
  def("POST", "/secrets/{secret-name}/backup", "BackupSecret", "Back up a secret", { pathParams: [SECRET] }),
  def("GET", "/secrets/{secret-name}/versions", "GetSecretVersions", "List secret versions", { pathParams: [SECRET], query: { maxresults: maxResults } }),
  def("GET", "/secrets/{secret-name}/{secret-version}", "GetSecret", "Get a secret version", { pathParams: [SECRET, SECRET_VERSION] }),
  def("PATCH", "/secrets/{secret-name}/{secret-version}", "UpdateSecret", "Update secret attributes", { pathParams: [SECRET, SECRET_VERSION], body: jsonBody }),
  def("GET", "/storage", "GetStorageAccounts", "List storage accounts", { query: { maxresults: maxResults } }),
  def("POST", "/storage/restore", "RestoreStorageAccount", "Restore a backed up storage account", { body: jsonBody }),
  def("DELETE", "/storage/{storage-account-name}", "DeleteStorageAccount", "Delete a storage account", { pathParams: [STORAGE] }),
  def("GET", "/storage/{storage-account-name}", "GetStorageAccount", "Get a storage account", { pathParams: [STORAGE] }),
  def("PATCH", "/storage/{storage-account-name}", "UpdateStorageAccount", "Update a storage account", { pathParams: [STORAGE], body: jsonBody }),
  def("PUT", "/storage/{storage-account-name}", "SetStorageAccount", "Create or update a storage account", { pathParams: [STORAGE], body: jsonBody }),
  def("POST", "/storage/{storage-account-name}/backup", "BackupStorageAccount", "Back up a storage account", { pathParams: [STORAGE] }),
  def("POST", "/storage/{storage-account-name}/regeneratekey", "RegenerateStorageAccountKey", "Regenerate a storage account key", { pathParams: [STORAGE], body: jsonBody }),
  def("GET", "/storage/{storage-account-name}/sas", "GetSasDefinitions", "List SAS definitions", { pathParams: [STORAGE], query: { maxresults: maxResults } }),
  def("DELETE", "/storage/{storage-account-name}/sas/{sas-definition-name}", "DeleteSasDefinition", "Delete a SAS definition", { pathParams: [STORAGE, SAS] }),
  def("GET", "/storage/{storage-account-name}/sas/{sas-definition-name}", "GetSasDefinition", "Get a SAS definition", { pathParams: [STORAGE, SAS] }),
  def("PATCH", "/storage/{storage-account-name}/sas/{sas-definition-name}", "UpdateSasDefinition", "Update a SAS definition", { pathParams: [STORAGE, SAS], body: jsonBody }),
  def("PUT", "/storage/{storage-account-name}/sas/{sas-definition-name}", "SetSasDefinition", "Create or update a SAS definition", { pathParams: [STORAGE, SAS], body: jsonBody }),
];

function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function toTool(client: KeyVaultClient, entry: ToolDef): McpTool {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of entry.pathParams ?? []) {
    shape[param] = pathParam(param);
  }
  for (const key of Object.keys(entry.query ?? {})) {
    const schema = entry.query?.[key];
    if (schema) {
      shape[key] = schema;
    }
  }
  if (entry.body) {
    shape.body = entry.body;
  }
  const schema = z.object(shape).strict();
  return {
    name: entry.name,
    description: entry.description,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const record = parsed as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const param of entry.pathParams ?? []) {
          pathParams[param] = String(record[param]);
        }
        const query: Record<string, QueryValue> = {};
        for (const key of Object.keys(entry.query ?? {})) {
          query[key] = toQueryValue(record[key]);
        }
        return client.request(entry.method, entry.path, {
          path: pathParams,
          query,
          body: entry.body ? record.body : undefined,
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KeyVaultClient): readonly McpTool[] {
  return TOOL_DEFS.map((entry) => toTool(client, entry));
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

export type { ClientOptions };
