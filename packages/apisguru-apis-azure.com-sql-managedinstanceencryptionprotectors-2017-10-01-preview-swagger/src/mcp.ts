import { z } from "zod";
import {
  ManagedInstanceEncryptionProtectorsClient,
  ApiError,
  type ManagedInstanceEncryptionProtector,
  type ManagedInstanceEncryptionProtectorListResult,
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

/** Semantic MCP server exposing every operation of the encryption protectors API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-managedinstanceencryptionprotectors-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PROTECTOR_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/encryptionProtector";

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance.");
const encryptionProtectorNameSchema = z
  .enum(["current"])
  .describe("The name of the encryption protector.");

const serverKeyTypeSchema = z
  .enum(["ServiceManaged", "AzureKeyVault"])
  .describe("The encryption protector type like 'ServiceManaged', 'AzureKeyVault'.");

const protectorPropertiesSchema = z
  .object({
    serverKeyName: z.string().optional().describe("The name of the managed instance key."),
    serverKeyType: serverKeyTypeSchema,
    thumbprint: z.string().optional().describe("Thumbprint of the server key."),
    uri: z.string().optional().describe("The URI of the server key."),
  })
  .strict();

const protectorSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    kind: z.string().optional().describe("Kind of encryption protector."),
    name: z.string().optional().describe("Resource name."),
    properties: protectorPropertiesSchema.optional(),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const instanceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
  })
  .strict();

const protectorKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    encryptionProtectorName: encryptionProtectorNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    encryptionProtectorName: encryptionProtectorNameSchema,
    body: protectorSchema.describe("The requested encryption protector resource state."),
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
export function createMcpTools(
  client: ManagedInstanceEncryptionProtectorsClient
): readonly McpTool[] {
  return [
    {
      name: "managed_instance_encryption_protectors_list_by_instance",
      description: "Gets a list of managed instance encryption protectors.",
      method: "GET",
      path: PROTECTOR_BASE,
      operationId: "ManagedInstanceEncryptionProtectors_ListByInstance",
      inputSchema: instanceKeySchema,
      handler: (input) =>
        run(
          instanceKeySchema,
          input,
          async (parsed): Promise<ManagedInstanceEncryptionProtectorListResult> =>
            client.listByInstance(parsed.subscriptionId, parsed.resourceGroupName, parsed.managedInstanceName)
        ),
    },
    {
      name: "managed_instance_encryption_protectors_get",
      description: "Gets a managed instance encryption protector.",
      method: "GET",
      path: `${PROTECTOR_BASE}/{encryptionProtectorName}`,
      operationId: "ManagedInstanceEncryptionProtectors_Get",
      inputSchema: protectorKeySchema,
      handler: (input) =>
        run(
          protectorKeySchema,
          input,
          async (parsed): Promise<ManagedInstanceEncryptionProtector> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.encryptionProtectorName
            )
        ),
    },
    {
      name: "managed_instance_encryption_protectors_create_or_update",
      description: "Updates an existing encryption protector.",
      method: "PUT",
      path: `${PROTECTOR_BASE}/{encryptionProtectorName}`,
      operationId: "ManagedInstanceEncryptionProtectors_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ManagedInstanceEncryptionProtector> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.encryptionProtectorName,
              parsed.body
            )
        ),
    },
    {
      name: "managed_instance_encryption_protectors_revalidate",
      description: "Revalidates an existing encryption protector.",
      method: "POST",
      path: `${PROTECTOR_BASE}/{encryptionProtectorName}/revalidate`,
      operationId: "ManagedInstanceEncryptionProtectors_Revalidate",
      inputSchema: protectorKeySchema,
      handler: (input) =>
        run(protectorKeySchema, input, async (parsed): Promise<null> => {
          await client.revalidate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.managedInstanceName,
            parsed.encryptionProtectorName
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedInstanceEncryptionProtectorsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagedInstanceEncryptionProtectorsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagedInstanceEncryptionProtectorsClient());
