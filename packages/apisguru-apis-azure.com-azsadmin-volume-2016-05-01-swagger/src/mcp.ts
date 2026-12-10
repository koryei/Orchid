import { z } from "zod";
import {
  VolumeClient,
  ApiError,
  type Volume,
  type VolumeList,
  type VolumeModel,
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

/** Semantic MCP server exposing every operation of the Volume API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-volume-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const VOLUMES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/storageSubSystems/{storageSubSystem}/storagePools/{storagePool}/volumes";

const VOLUME_ITEM = `${VOLUMES_BASE}/{volume}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const locationSchema = z.string().min(1).describe("Location of the resource.");
const storageSubSystemSchema = z.string().min(1).describe("Name of the storage system.");
const storagePoolSchema = z.string().min(1).describe("Storage pool name.");
const volumeSchema = z.string().min(1).describe("Name of the storage volume.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const volumeModelSchema: z.ZodType<VolumeModel> = z
  .object({
    fileSystem: z.string().optional().describe("Filesystem type."),
    remainingSizeGB: z.number().optional().describe("Amount of free space in GB."),
    sizeGB: z.number().optional().describe("Total amount of space in GB."),
    volumeLabel: z.string().optional().describe("Volume label."),
  })
  .strict();

const volumeResourceSchema: z.ZodType<Volume> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: volumeModelSchema.optional().describe("Properties of a volume."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const listVolumesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    storageSubSystem: storageSubSystemSchema,
    storagePool: storagePoolSchema,
    filter: filterSchema,
  })
  .strict();

const volumeRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    storageSubSystem: storageSubSystemSchema,
    storagePool: storagePoolSchema,
    volume: volumeSchema,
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
export function createMcpTools(client: VolumeClient): readonly McpTool[] {
  return [
    {
      name: "volumes_list",
      description: "Returns a list of all storage volumes at a location.",
      method: "GET",
      path: VOLUMES_BASE,
      operationId: "Volumes_List",
      inputSchema: listVolumesSchema,
      handler: (input) =>
        run(listVolumesSchema, input, async (parsed): Promise<VolumeList> => client.listVolumes(parsed)),
    },
    {
      name: "volumes_get",
      description: "Return the requested a storage volume.",
      method: "GET",
      path: VOLUME_ITEM,
      operationId: "Volumes_Get",
      inputSchema: volumeRefSchema,
      handler: (input) =>
        run(volumeRefSchema, input, async (parsed): Promise<Volume> => client.getVolume(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VolumeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VolumeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VolumeClient());

/** Strict Zod schema of the Volume resource returned by the API. */
export const VOLUME_SCHEMA = volumeResourceSchema;
