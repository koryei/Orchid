import { z } from "zod";
import {
  FabricLocationClient,
  ApiError,
  type FabricLocation,
  type FabricLocationList,
  type FabricLocationModel,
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

/** Semantic MCP server exposing every operation of the Fabric Location API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-fabriclocation-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const FABRIC_LOCATIONS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations";

const FABRIC_LOCATION_ITEM = `${FABRIC_LOCATIONS_BASE}/{fabricLocation}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group.");
const fabricLocationSchema = z.string().min(1).describe("Fabric location.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("List of key-value pairs.");

const fabricLocationModelSchema: z.ZodType<FabricLocationModel> = z
  .object({
    exclusiveAdminOperationName: z
      .string()
      .optional()
      .describe("Name of the running exclusive admin operation."),
    exclusiveAdminOperationRunning: z
      .boolean()
      .optional()
      .describe("Value for whether an exclusive admin operation is running."),
    externalDNSIPAddress01: z.string().optional().describe("First external IP address of the DNS server."),
    externalDNSIPAddress02: z.string().optional().describe("Second external IP address of the DNS server."),
    pepIpAddresses: z
      .array(z.string())
      .optional()
      .describe("The IP addresses of the privileged endpoints."),
    shutDownActionPlanEndTime: z
      .string()
      .optional()
      .describe("Last known stamp stop time for the shut down action plan."),
    shutDownActionPlanStartTime: z
      .string()
      .optional()
      .describe("Last known stamp start time for the shut down action plan."),
    stampInformationId: z.string().optional().describe("The deployment id of the stamp."),
    startUpActionPlanEndTime: z
      .string()
      .optional()
      .describe("Last known stamp stop time for the start up action plan."),
    startUpActionPlanStartTime: z
      .string()
      .optional()
      .describe("Last known stamp start time for the start up action plan."),
    timeServer: z.string().optional().describe("The IP address of the time server."),
  })
  .strict();

const fabricLocationSchemaZod: z.ZodType<FabricLocation> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("The region where the resource is located."),
    name: z.string().optional().describe("Name of the resource."),
    properties: fabricLocationModelSchema.optional().describe("All properties of a fabric location resource."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const listFabricLocationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    filter: filterSchema,
  })
  .strict();

const fabricLocationRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    fabricLocation: fabricLocationSchema,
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
export function createMcpTools(client: FabricLocationClient): readonly McpTool[] {
  return [
    {
      name: "fabric_locations_list",
      description: "Returns a list of all fabric locations.",
      method: "GET",
      path: FABRIC_LOCATIONS_BASE,
      operationId: "FabricLocations_List",
      inputSchema: listFabricLocationsSchema,
      handler: (input) =>
        run(
          listFabricLocationsSchema,
          input,
          async (parsed): Promise<FabricLocationList> => client.listFabricLocations(parsed)
        ),
    },
    {
      name: "fabric_locations_get",
      description: "Returns the requested fabric location.",
      method: "GET",
      path: FABRIC_LOCATION_ITEM,
      operationId: "FabricLocations_Get",
      inputSchema: fabricLocationRefSchema,
      handler: (input) =>
        run(
          fabricLocationRefSchema,
          input,
          async (parsed): Promise<FabricLocation> => client.getFabricLocation(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FabricLocationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FabricLocationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FabricLocationClient());

/** Strict Zod schema of the FabricLocation resource returned by the API. */
export const FABRIC_LOCATION_SCHEMA = fabricLocationSchemaZod;
