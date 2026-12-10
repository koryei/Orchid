import { z } from "zod";
import {
  ApiError,
  ServiceTagsClient,
  type ServiceTagInformation,
  type ServiceTagInformationPropertiesFormat,
  type ServiceTagsListResult,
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

/** Semantic MCP server exposing every operation of the service tags API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-servicetags-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const locationSchema = z
  .string()
  .min(1)
  .describe("The location used as a reference for version of the service tags.");

const listServiceTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
  })
  .strict();

const serviceTagInformationPropertiesSchema: z.ZodType<ServiceTagInformationPropertiesFormat> = z
  .object({
    addressPrefixes: z
      .array(z.string())
      .optional()
      .describe("The list of IP address prefixes."),
    changeNumber: z.string().optional().describe("The iteration number of service tag."),
    region: z.string().optional().describe("The region of service tag."),
    systemService: z.string().optional().describe("The name of system service."),
  })
  .strict();

const serviceTagInformationSchema: z.ZodType<ServiceTagInformation> = z
  .object({
    id: z.string().optional().describe("The ID of service tag."),
    name: z.string().optional().describe("The name of service tag."),
    properties: serviceTagInformationPropertiesSchema.optional(),
  })
  .strict();

const serviceTagsListResultSchema: z.ZodType<ServiceTagsListResult> = z
  .object({
    changeNumber: z.string().optional().describe("The iteration number."),
    cloud: z.string().optional().describe("The name of the cloud."),
    id: z.string().optional().describe("The ID of the cloud."),
    name: z.string().optional().describe("The name of the cloud."),
    type: z.string().optional().describe("The azure resource type."),
    values: z
      .array(serviceTagInformationSchema)
      .optional()
      .describe("The list of service tag information resources."),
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
export function createMcpTools(client: ServiceTagsClient): readonly McpTool[] {
  return [
    {
      name: "service_tags_list",
      description:
        "Gets a list of service tag information resources for a subscription, including every address prefix per service tag.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags",
      operationId: "ServiceTags_List",
      inputSchema: listServiceTagsSchema,
      handler: (input) =>
        run(
          listServiceTagsSchema,
          input,
          async (parsed): Promise<ServiceTagsListResult> =>
            client.listServiceTags({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceTagsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceTagsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceTagsClient());

/** Runtime schema of a `ServiceTagsListResult` payload. */
export const SERVICE_TAGS_LIST_RESULT_SCHEMA = serviceTagsListResultSchema;
