import { z } from "zod";
import {
  ApiError,
  KeyVaultSecretsClient,
  type ClientOptions,
  type Secret,
  type SecretCreateOrUpdateParameters,
  type SecretListResult,
  type SecretPatchParameters,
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

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-secrets-2018-02-14-swagger";
const SERVER_VERSION = "0.0.1";

const scopeFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify the Azure subscription"),
  resourceGroupName: z.string().min(1).describe("The name of the Resource Group to which the vault belongs"),
  vaultName: z.string().min(1).describe("The name of the vault"),
};

const secretNameField = z.string().min(1).describe("The name of the secret");

const attributesSchema = z
  .object({
    created: z.number().int().optional().describe("Creation time in seconds since 1970-01-01T00:00:00Z"),
    enabled: z.boolean().optional().describe("Determines whether the object is enabled"),
    exp: z.number().int().optional().describe("Expiry date in seconds since 1970-01-01T00:00:00Z"),
    nbf: z.number().int().optional().describe("Not before date in seconds since 1970-01-01T00:00:00Z"),
    updated: z.number().int().optional().describe("Last updated time in seconds since 1970-01-01T00:00:00Z"),
  })
  .strict();

const secretPropertiesSchema = z
  .object({
    attributes: attributesSchema.optional(),
    contentType: z.string().optional().describe("The content type of the secret"),
    secretUri: z.string().optional().describe("The URI to retrieve the current version of the secret"),
    secretUriWithVersion: z
      .string()
      .optional()
      .describe("The URI to retrieve the specific version of the secret"),
    value: z.string().optional().describe("The value of the secret"),
  })
  .strict();

const patchPropertiesSchema = z
  .object({
    attributes: attributesSchema.optional(),
    contentType: z.string().optional().describe("The content type of the secret"),
    value: z.string().optional().describe("The value of the secret"),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("The tags that will be assigned to the secret");

const listSchema = z.object({ ...scopeFields, top: z.number().int().min(1).optional() }).strict();

const getSchema = z.object({ ...scopeFields, secretName: secretNameField }).strict();

const updateSchema = z
  .object({
    ...scopeFields,
    secretName: secretNameField,
    properties: patchPropertiesSchema.optional(),
    tags: tagsSchema,
  })
  .strict();

const createSchema = z
  .object({
    ...scopeFields,
    secretName: secretNameField,
    properties: secretPropertiesSchema,
    tags: tagsSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KeyVaultSecretsClient): readonly McpTool[] {
  return [
    {
      name: "secrets_list",
      description:
        "List the secrets in a vault, optionally limiting results with $top, from GET .../vaults/{vaultName}/secrets.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets",
      operationId: "Secrets_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SecretListResult> =>
          client.listSecrets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
            },
            { top: parsed.top }
          )
        ),
    },
    {
      name: "secrets_get",
      description: "Get the specified secret from a vault via GET .../secrets/{secretName}.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}",
      operationId: "Secrets_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Secret> =>
          client.getSecret({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            secretName: parsed.secretName,
          })
        ),
    },
    {
      name: "secrets_update",
      description: "Update a secret in the specified subscription via PATCH .../secrets/{secretName}.",
      method: "PATCH",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}",
      operationId: "Secrets_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Secret> => {
          const body: SecretPatchParameters = {
            properties: parsed.properties,
            tags: parsed.tags,
          };
          return client.updateSecret(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              secretName: parsed.secretName,
            },
            body
          );
        }),
    },
    {
      name: "secrets_create_or_update",
      description: "Create or update a secret in a key vault via PUT .../secrets/{secretName}.",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets/{secretName}",
      operationId: "Secrets_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Secret> => {
          const body: SecretCreateOrUpdateParameters = {
            properties: parsed.properties,
            tags: parsed.tags,
          };
          return client.createOrUpdateSecret(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              secretName: parsed.secretName,
            },
            body
          );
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

export type { ClientOptions };
