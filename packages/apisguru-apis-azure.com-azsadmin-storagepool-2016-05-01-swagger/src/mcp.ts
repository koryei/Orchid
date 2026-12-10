import { z } from "zod";
import {
  StoragePoolClient,
  ApiError,
  type StoragePool,
  type StoragePoolList,
  type StoragePoolModel,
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

/** Semantic MCP server exposing every operation of the Storage Pool API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-storagepool-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const STORAGE_POOLS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/storageSubSystems/{storageSubSystem}/storagePools";
const STORAGE_POOL_ITEM = `${STORAGE_POOLS_BASE}/{storagePool}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const storageSubSystemSchema = z.string().min(1).describe("Name of the storage system.");
const storagePoolNameSchema = z.string().min(1).describe("Storage pool name.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const storagePoolModelSchema: z.ZodType<StoragePoolModel> = z
  .object({
    sizeGB: z.number().int().optional().describe("Amount of space in the storage pool in GB."),
  })
  .strict();

const storagePoolSchema: z.ZodType<StoragePool> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: storagePoolModelSchema.optional().describe("All properties of a storage pool."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
  storageSubSystem: storageSubSystemSchema,
};

const listStoragePoolsSchema = z.object({ ...scopeShape, filter: filterSchema }).strict();

const storagePoolRefSchema = z.object({ ...scopeShape, storagePool: storagePoolNameSchema }).strict();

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
export function createMcpTools(client: StoragePoolClient): readonly McpTool[] {
  return [
    {
      name: "storage_pools_list",
      description: "Returns a list of all storage pools for a location.",
      method: "GET",
      path: STORAGE_POOLS_BASE,
      operationId: "StoragePools_List",
      inputSchema: listStoragePoolsSchema,
      handler: (input) =>
        run(listStoragePoolsSchema, input, async (parsed): Promise<StoragePoolList> =>
          client.listStoragePools(parsed)
        ),
    },
    {
      name: "storage_pools_get",
      description: "Return the requested storage pool.",
      method: "GET",
      path: STORAGE_POOL_ITEM,
      operationId: "StoragePools_Get",
      inputSchema: storagePoolRefSchema,
      handler: (input) =>
        run(storagePoolRefSchema, input, async (parsed): Promise<StoragePool> => client.getStoragePool(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StoragePoolClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StoragePoolClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StoragePoolClient());
