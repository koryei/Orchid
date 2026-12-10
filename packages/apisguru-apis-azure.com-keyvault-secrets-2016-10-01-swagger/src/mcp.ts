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

/** Semantic MCP server exposing every operation of the Azure Key Vault secrets service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-secrets-2016-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const VAULT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}";

const SECRETS_PATH = `${VAULT_BASE}/secrets`;
const SECRET_PATH = `${VAULT_BASE}/secrets/{secretName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the Resource Group to which the vault belongs");

const vaultNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("The name of the vault");

const secretNameSchema = z
  .string()
  .min(1)
  .max(127)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("The name of the secret");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-01)");

const attributesSchema = z
  .object({
    created: z.number().int().optional().describe("Creation time in seconds since 1970-01-01T00:00:00Z"),
    enabled: z.boolean().optional().describe("Determines whether the object is enabled"),
    exp: z.number().int().optional().describe("Expiry date in seconds since 1970-01-01T00:00:00Z"),
    nbf: z.number().int().optional().describe("Not before date in seconds since 1970-01-01T00:00:00Z"),
    updated: z.number().int().optional().describe("Last updated time in seconds since 1970-01-01T00:00:00Z"),
  })
  .strict();

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("The tags that will be assigned to the secret");

const secretPropertiesSchema = z
  .object({
    attributes: attributesSchema.optional(),
    contentType: z.string().optional().describe("The content type of the secret"),
    secretUri: z.string().optional().describe("The URI to retrieve the current version of the secret"),
    secretUriWithVersion: z.string().optional().describe("The URI to retrieve the specific version of the secret"),
    value: z.string().optional().describe("The value of the secret"),
  })
  .strict();

const secretPatchPropertiesSchema = z
  .object({
    attributes: attributesSchema.optional(),
    contentType: z.string().optional().describe("The content type of the secret"),
    value: z.string().optional().describe("The value of the secret"),
  })
  .strict();

const vaultFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  vaultName: vaultNameSchema,
  apiVersion: apiVersionSchema,
};

const listSchema = z
  .object({
    ...vaultFields,
    $top: z.number().int().min(1).optional().describe("Maximum number of results to return"),
  })
  .strict();

const getSchema = z
  .object({
    ...vaultFields,
    secretName: secretNameSchema,
  })
  .strict();

const patchSchema = z
  .object({
    ...vaultFields,
    secretName: secretNameSchema,
    properties: z
      .object({
        attributes: attributesSchema.optional(),
        contentType: z.string().optional(),
        value: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Properties of the secret"),
    tags: tagsSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...vaultFields,
    secretName: secretNameSchema,
    properties: z
      .object({
        attributes: attributesSchema.optional(),
        contentType: z.string().optional(),
        value: z.string().optional(),
      })
      .strict()
      .describe("Properties of the secret"),
    tags: tagsSchema.optional(),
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

function toPatchParameters(parsed: z.infer<typeof patchSchema>): SecretPatchParameters {
  const parameters: SecretPatchParameters = {};
  const properties: { attributes?: z.infer<typeof attributesSchema>; contentType?: string; value?: string } = {};
  if (parsed.properties?.attributes !== undefined) {
    properties.attributes = parsed.properties.attributes;
  }
  if (parsed.properties?.contentType !== undefined) {
    properties.contentType = parsed.properties.contentType;
  }
  if (parsed.properties?.value !== undefined) {
    properties.value = parsed.properties.value;
  }
  return {
    ...(parsed.tags === undefined ? {} : { tags: parsed.tags }),
    properties,
  };
}

function toCreateParameters(parsed: z.infer<typeof createOrUpdateSchema>): SecretCreateOrUpdateParameters {
  const properties: { attributes?: z.infer<typeof attributesSchema>; contentType?: string; value?: string } = {};
  if (parsed.properties.attributes !== undefined) {
    properties.attributes = parsed.properties.attributes;
  }
  if (parsed.properties.contentType !== undefined) {
    properties.contentType = parsed.properties.contentType;
  }
  if (parsed.properties.value !== undefined) {
    properties.value = parsed.properties.value;
  }
  return {
    ...(parsed.tags === undefined ? {} : { tags: parsed.tags }),
    properties,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "secrets_list",
      description:
        "Gets information about the secrets in a vault from GET .../vaults/{vaultName}/secrets, optionally limiting results with $top.",
      method: "GET",
      path: SECRETS_PATH,
      operationId: "Secrets_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SecretListResult> =>
          client.secretsList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              ...(parsed.$top === undefined ? {} : { top: parsed.$top }),
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "secrets_get",
      description: "Gets the specified secret from GET .../vaults/{vaultName}/secrets/{secretName}.",
      method: "GET",
      path: SECRET_PATH,
      operationId: "Secrets_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Secret> =>
          client.secretsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              secretName: parsed.secretName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "secrets_update",
      description:
        "Updates a secret via PATCH .../vaults/{vaultName}/secrets/{secretName} with new properties, attributes or tags.",
      method: "PATCH",
      path: SECRET_PATH,
      operationId: "Secrets_Update",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Secret> =>
          client.secretsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              secretName: parsed.secretName,
            },
            toPatchParameters(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "secrets_create_or_update",
      description:
        "Creates or updates a secret via PUT .../vaults/{vaultName}/secrets/{secretName} with the supplied properties and tags.",
      method: "PUT",
      path: SECRET_PATH,
      operationId: "Secrets_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Secret> =>
          client.secretsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
              secretName: parsed.secretName,
            },
            toCreateParameters(parsed),
            { apiVersion: parsed.apiVersion }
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
