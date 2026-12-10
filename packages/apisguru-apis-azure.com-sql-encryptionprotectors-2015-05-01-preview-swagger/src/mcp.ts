import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EncryptionProtector,
  type EncryptionProtectorListResult,
  type EncryptionProtectorName,
  type ServerKeyType,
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

/** Semantic MCP server exposing every operation of the Azure SQL Encryption Protectors API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-encryptionprotectors-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/encryptionProtector";
const PROTECTOR_PATH = `${SERVER_PATH}/{encryptionProtectorName}`;
const REVALIDATE_PATH = `${PROTECTOR_PATH}/revalidate`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2015-05-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal"
  );

const serverNameSchema = z.string().min(1).describe("The name of the server");

const encryptionProtectorNameSchema = z
  .enum(["current"])
  .describe("The name of the encryption protector");

const serverKeyTypeSchema = z
  .enum(["ServiceManaged", "AzureKeyVault"])
  .describe("The encryption protector type like 'ServiceManaged', 'AzureKeyVault'");

const encryptionProtectorPropertiesSchema = z
  .object({
    serverKeyName: z.string().optional().describe("The name of the server key"),
    serverKeyType: serverKeyTypeSchema,
    subregion: z.string().optional().describe("Subregion of the encryption protector"),
    thumbprint: z.string().optional().describe("Thumbprint of the server key"),
    uri: z.string().optional().describe("The URI of the server key"),
  })
  .strict()
  .describe("Properties for an encryption protector execution");

const encryptionProtectorSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    kind: z.string().optional().describe("Kind of encryption protector"),
    location: z.string().optional().describe("Resource location"),
    properties: encryptionProtectorPropertiesSchema.optional(),
  })
  .strict()
  .describe("The server encryption protector");

const serverPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const protectorPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    encryptionProtectorName: encryptionProtectorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    encryptionProtectorName: encryptionProtectorNameSchema,
    body: encryptionProtectorSchema.describe("The requested encryption protector resource state"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "encryption_protectors_list_by_server",
      description:
        "Gets a list of server encryption protectors from GET " +
        `${SERVER_PATH}.`,
      method: "GET",
      path: SERVER_PATH,
      operationId: "EncryptionProtectors_ListByServer",
      inputSchema: serverPathSchema,
      handler: (input) =>
        run(serverPathSchema, input, async (parsed): Promise<EncryptionProtectorListResult> =>
          client.listByServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "encryption_protectors_get",
      description: `Gets a server encryption protector from GET ${PROTECTOR_PATH}.`,
      method: "GET",
      path: PROTECTOR_PATH,
      operationId: "EncryptionProtectors_Get",
      inputSchema: protectorPathSchema,
      handler: (input) =>
        run(protectorPathSchema, input, async (parsed): Promise<EncryptionProtector> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            encryptionProtectorName: parsed.encryptionProtectorName as EncryptionProtectorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "encryption_protectors_create_or_update",
      description: `Updates an existing encryption protector from PUT ${PROTECTOR_PATH}.`,
      method: "PUT",
      path: PROTECTOR_PATH,
      operationId: "EncryptionProtectors_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<EncryptionProtector> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            encryptionProtectorName: parsed.encryptionProtectorName as EncryptionProtectorName,
            body: {
              ...parsed.body,
              properties: parsed.body.properties
                ? {
                    ...parsed.body.properties,
                    serverKeyType: parsed.body.properties.serverKeyType as ServerKeyType,
                  }
                : undefined,
            },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "encryption_protectors_revalidate",
      description: `Revalidates an existing encryption protector from POST ${REVALIDATE_PATH}.`,
      method: "POST",
      path: REVALIDATE_PATH,
      operationId: "EncryptionProtectors_Revalidate",
      inputSchema: protectorPathSchema,
      handler: (input) =>
        run(protectorPathSchema, input, async (parsed): Promise<void> =>
          client.revalidate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            encryptionProtectorName: parsed.encryptionProtectorName as EncryptionProtectorName,
            apiVersion: parsed.apiVersion,
          })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
