import { z } from "zod";
import {
  ApiError,
  FileShareClient,
  type FileShare,
  type FileShareList,
  type FileShareModel,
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

/** Semantic MCP server exposing every operation of the File Share API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-fileshare-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials that uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
  );
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const fileShareNameSchema = z.string().min(1).describe("Fabric file share name.");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter parameter applied to the file share listing.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const fileShareModelSchema: z.ZodType<FileShareModel> = z
  .object({
    associatedVolume: z.string().optional().describe("Associated volume ID."),
    uncPath: z.string().optional().describe("The UNCPath for the fileshare."),
  })
  .strict();

const fileShareSchema: z.ZodType<FileShare> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: fileShareModelSchema.optional().describe("Properties of a file share resource."),
    tags: stringDictionarySchema.optional(),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const fileShareListSchema: z.ZodType<FileShareList> = z
  .object({
    value: z.array(fileShareSchema).optional().describe("List of fabric file shares."),
  })
  .strict();

const locationScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
};

const listFileSharesSchema = z.object({ ...locationScopeShape, filter: filterSchema }).strict();

const fileShareRefSchema = z.object({ ...locationScopeShape, fileShare: fileShareNameSchema }).strict();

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
export function createMcpTools(client: FileShareClient): readonly McpTool[] {
  return [
    {
      name: "file_shares_list",
      description: "Returns a list of all fabric file shares at a certain location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/fileShares",
      operationId: "FileShares_List",
      inputSchema: listFileSharesSchema,
      handler: (input) =>
        run(listFileSharesSchema, input, async (parsed): Promise<FileShareList> => client.listFileShares(parsed)),
    },
    {
      name: "file_shares_get",
      description: "Returns the requested fabric file share.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/fileShares/{fileShare}",
      operationId: "FileShares_Get",
      inputSchema: fileShareRefSchema,
      handler: (input) => run(fileShareRefSchema, input, async (parsed): Promise<FileShare> => client.getFileShare(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FileShareClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FileShareClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FileShareClient());

/** Schema of a pageable file share list, re-exported for consumers. */
export { fileShareListSchema };
