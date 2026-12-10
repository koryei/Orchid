import { z } from "zod";
import {
  ApiError,
  KeyVaultSecretsClient,
  type Attributes,
  type Secret,
  type SecretAttributes,
  type SecretCreateOrUpdateParameters,
  type SecretListResult,
  type SecretPatchParameters,
  type SecretPatchProperties,
  type SecretProperties,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Key Vault secrets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-secrets-2019-09-01-swagger";
const SERVER_VERSION = "0.0.1";
const SECRETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets";
const SECRET_PATH = `${SECRETS_PATH}/{secretName}`;

const attributesSchema: z.ZodType<Attributes> = z
  .object({
    created: z.number().int().optional().describe("Creation time in seconds since 1970-01-01T00:00:00Z."),
    enabled: z.boolean().optional().describe("Determines whether the object is enabled."),
    exp: z.number().int().optional().describe("Expiry date in seconds since 1970-01-01T00:00:00Z."),
    nbf: z.number().int().optional().describe("Not before date in seconds since 1970-01-01T00:00:00Z."),
    updated: z.number().int().optional().describe("Last updated time in seconds since 1970-01-01T00:00:00Z."),
  })
  .strict();

/** Strict Zod schema for secret management attributes. */
export const secretAttributesSchema: z.ZodType<SecretAttributes> = attributesSchema;

/** Strict Zod schema for the writable secret properties. */
export const secretPropertiesSchema: z.ZodType<SecretProperties> = z
  .object({
    attributes: secretAttributesSchema.optional().describe("Secret management attributes."),
    contentType: z.string().optional().describe("The content type of the secret."),
    secretUri: z.string().optional().describe("The URI to retrieve the current version of the secret."),
    secretUriWithVersion: z
      .string()
      .optional()
      .describe("The URI to retrieve the specific version of the secret."),
    value: z.string().optional().describe("The value of the secret."),
  })
  .strict();

/** Strict Zod schema for the `Secret` resource payload. */
export const secretSchema: z.ZodType<Secret> = z
  .object({
    id: z.string().optional().describe("Fully qualified identifier of the key vault resource."),
    location: z.string().optional().describe("Azure location of the key vault resource."),
    name: z.string().optional().describe("Name of the key vault resource."),
    tags: z.record(z.string()).optional().describe("Tags assigned to the key vault resource."),
    type: z.string().optional().describe("Resource type of the key vault resource."),
    properties: secretPropertiesSchema.describe("Properties of the secret."),
  })
  .strict();

/** Strict Zod schema for the `SecretListResult` payload. */
export const secretListResultSchema: z.ZodType<SecretListResult> = z
  .object({
    nextLink: z.string().optional().describe("The URL to get the next set of secrets."),
    value: z.array(secretSchema).optional().describe("The list of secrets."),
  })
  .strict();

/** Strict Zod schema for patch properties. */
export const secretPatchPropertiesSchema: z.ZodType<SecretPatchProperties> = z
  .object({
    attributes: secretAttributesSchema.optional().describe("Secret management attributes."),
    contentType: z.string().optional().describe("The content type of the secret."),
    value: z.string().optional().describe("The value of the secret."),
  })
  .strict();

/** Strict Zod schema for `SecretPatchParameters`. */
export const secretPatchParametersSchema: z.ZodType<SecretPatchParameters> = z
  .object({
    properties: secretPatchPropertiesSchema.optional().describe("Properties of the secret."),
    tags: z.record(z.string()).optional().describe("The tags that will be assigned to the secret."),
  })
  .strict();

/** Strict Zod schema for `SecretCreateOrUpdateParameters`. */
export const secretCreateOrUpdateParametersSchema: z.ZodType<SecretCreateOrUpdateParameters> = z
  .object({
    properties: secretPropertiesSchema.describe("Properties of the secret."),
    tags: z.record(z.string()).optional().describe("The tags that will be assigned to the secret."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the Resource Group to which the vault belongs.");
const vaultName = z.string().min(1).describe("The name of the vault.");
const secretName = z.string().min(1).describe("The name of the secret.");

const vaultScopeShape = {
  subscriptionId,
  resourceGroupName,
  vaultName,
};

const secretScopeShape = {
  ...vaultScopeShape,
  secretName,
};

const listSecretsInputSchema = z
  .object({
    ...vaultScopeShape,
    top: z.number().int().positive().optional().describe("Maximum number of results to return."),
  })
  .strict();

const getSecretInputSchema = z.object({ ...secretScopeShape }).strict();

const updateSecretInputSchema = z
  .object({
    ...secretScopeShape,
    body: secretPatchParametersSchema.describe("Parameters to patch the secret."),
  })
  .strict();

const createOrUpdateSecretInputSchema = z
  .object({
    ...secretScopeShape,
    body: secretCreateOrUpdateParametersSchema.describe("Parameters to create or update the secret."),
  })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KeyVaultSecretsClient): readonly McpTool[] {
  return [
    {
      name: "keyvault_secrets_list",
      description: "List the secrets in a key vault.",
      method: "GET",
      path: SECRETS_PATH,
      operationId: "Secrets_List",
      inputSchema: listSecretsInputSchema,
      handler: (input) =>
        run(listSecretsInputSchema, input, async (parsed): Promise<SecretListResult> =>
          client.listSecrets(parsed)
        ),
    },
    {
      name: "keyvault_secrets_list_all",
      description: "List every secret in a key vault, following nextLink pagination to the last page.",
      method: "GET",
      path: SECRETS_PATH,
      operationId: "Secrets_List",
      inputSchema: listSecretsInputSchema,
      handler: (input) =>
        run(listSecretsInputSchema, input, async (parsed): Promise<readonly Secret[]> =>
          client.listAllSecrets(parsed)
        ),
    },
    {
      name: "keyvault_secrets_get",
      description: "Get the specified secret from a key vault.",
      method: "GET",
      path: SECRET_PATH,
      operationId: "Secrets_Get",
      inputSchema: getSecretInputSchema,
      handler: (input) =>
        run(getSecretInputSchema, input, async (parsed): Promise<Secret> => client.getSecret(parsed)),
    },
    {
      name: "keyvault_secrets_update",
      description: "Update a secret in the specified subscription.",
      method: "PATCH",
      path: SECRET_PATH,
      operationId: "Secrets_Update",
      inputSchema: updateSecretInputSchema,
      handler: (input) =>
        run(updateSecretInputSchema, input, async (parsed): Promise<Secret> => {
          const { body, ...scope } = parsed;
          return client.updateSecret(scope, body);
        }),
    },
    {
      name: "keyvault_secrets_create_or_update",
      description: "Create or update a secret in a key vault in the specified subscription.",
      method: "PUT",
      path: SECRET_PATH,
      operationId: "Secrets_CreateOrUpdate",
      inputSchema: createOrUpdateSecretInputSchema,
      handler: (input) =>
        run(createOrUpdateSecretInputSchema, input, async (parsed): Promise<Secret> => {
          const { body, ...scope } = parsed;
          return client.createOrUpdateSecret(scope, body);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KeyVaultSecretsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KeyVaultSecretsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultSecretsClient());
