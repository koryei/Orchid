import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Key Vault Secrets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-secrets-2018-02-14-preview-swagger";
const SERVER_VERSION = "2018-02-14-preview";

const SECRETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/secrets";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The name of the Resource Group to which the vault belongs");
const vaultName = z.string().min(3).max(24).describe("The name of the vault");
const secretName = z.string().min(1).max(127).describe("The name of the secret");

const secretAttributes = z
  .object({
    enabled: z.boolean().optional().describe("Determines whether the object is enabled"),
    exp: z.number().int().optional().describe("Expiry date in seconds since 1970-01-01T00:00:00Z"),
    nbf: z.number().int().optional().describe("Not before date in seconds since 1970-01-01T00:00:00Z"),
  })
  .strict();

const tags = z.record(z.string()).optional().describe("Tags assigned to the secret");

const secretProperties = z
  .object({
    attributes: secretAttributes.optional(),
    contentType: z.string().optional().describe("The content type of the secret"),
    value: z.string().optional().describe("The value of the secret"),
  })
  .strict();

const secretPatchProperties = secretProperties;

const secretCreateOrUpdateParameters = z
  .object({
    properties: secretProperties,
    tags,
  })
  .strict();

const secretPatchParameters = z
  .object({
    properties: secretPatchProperties.optional(),
    tags,
  })
  .strict();

const vaultScope = z.object({ subscriptionId, resourceGroupName, vaultName }).strict();
const secretScope = z.object({ subscriptionId, resourceGroupName, vaultName, secretName }).strict();
const secretCreateBody = z
  .object({ subscriptionId, resourceGroupName, vaultName, secretName, body: secretCreateOrUpdateParameters })
  .strict();
const secretPatchBody = z
  .object({ subscriptionId, resourceGroupName, vaultName, secretName, body: secretPatchParameters })
  .strict();
const listSecretsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    vaultName,
    top: z.number().int().positive().optional().describe("Maximum number of results to return"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "secrets_list",
      description: "List the secrets in a vault, paged with an optional $top limit.",
      method: "GET",
      path: SECRETS_PATH,
      operationId: "Secrets_List",
      inputSchema: listSecretsSchema,
      handler: (input) =>
        run(
          listSecretsSchema,
          input,
          async (parsed): Promise<SecretListResult> =>
            client.listSecrets({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              top: parsed.top,
            })
        ),
    },
    {
      name: "secrets_get",
      description: "Get the specified secret from a vault.",
      method: "GET",
      path: `${SECRETS_PATH}/{secretName}`,
      operationId: "Secrets_Get",
      inputSchema: secretScope,
      handler: (input) =>
        run(
          secretScope,
          input,
          async (parsed): Promise<Secret> =>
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
      description: "Update the attributes, content type, tags or value of an existing secret.",
      method: "PATCH",
      path: `${SECRETS_PATH}/{secretName}`,
      operationId: "Secrets_Update",
      inputSchema: secretPatchBody,
      handler: (input) =>
        run(
          secretPatchBody,
          input,
          async (parsed): Promise<Secret> =>
            client.updateSecret(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                vaultName: parsed.vaultName,
                secretName: parsed.secretName,
              },
              parsed.body as SecretPatchParameters
            )
        ),
    },
    {
      name: "secrets_create_or_update",
      description: "Create or update a secret in a key vault in the specified subscription.",
      method: "PUT",
      path: `${SECRETS_PATH}/{secretName}`,
      operationId: "Secrets_CreateOrUpdate",
      inputSchema: secretCreateBody,
      handler: (input) =>
        run(
          secretCreateBody,
          input,
          async (parsed): Promise<Secret> =>
            client.createOrUpdateSecret(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                vaultName: parsed.vaultName,
                secretName: parsed.secretName,
              },
              parsed.body as SecretCreateOrUpdateParameters
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
