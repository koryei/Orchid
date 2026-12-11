import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RegionListResult,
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

/** A tool descriptor returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the API Management spec. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-26";
const SERVER_VERSION = "0.0.1";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const REGIONS_PATH = `${SERVICE_PATH}/regions`;

const listByServiceSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
    serviceName: z
      .string()
      .min(1)
      .max(50)
      .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
      .describe("The name of the API Management service, e.g. apimService1"),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Version of the API to be used with the client request, e.g. 2023-03-01-preview"),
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "region_list_by_service",
      description:
        "Lists all azure regions in which the API Management service exists (GET .../service/{serviceName}/regions).",
      method: "GET",
      path: REGIONS_PATH,
      operationId: "Region_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<RegionListResult> =>
            client.regionListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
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
