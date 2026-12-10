import { z } from "zod";
import {
  ApiError,
  NetworkEndpointServiceClient,
  type EndpointServiceResult,
  type EndpointServicesListResult,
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

/** Semantic MCP server exposing every operation of the endpoint service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-endpointservice-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const ENDPOINT_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const locationSchema = z
  .string()
  .min(1)
  .describe("The location to check available endpoint services, for example `westus`.");

const listAvailableEndpointServicesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    nextLink: z
      .string()
      .url()
      .optional()
      .describe("Optional continuation URL from a previous response to page through results."),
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

/** Summarise an endpoint services page into a compact semantic shape. */
export function summariseEndpointServices(
  result: EndpointServicesListResult
): readonly { id?: string; name?: string; type?: string }[] {
  const entries: readonly EndpointServiceResult[] = result.value ?? [];
  return entries.map((entry) => ({
    ...(entry.id === undefined ? {} : { id: entry.id }),
    ...(entry.name === undefined ? {} : { name: entry.name }),
    ...(entry.type === undefined ? {} : { type: entry.type }),
  }));
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkEndpointServiceClient): readonly McpTool[] {
  return [
    {
      name: "available_endpoint_services_list",
      description:
        "Lists what values of endpoint services are available for use in an Azure region, optionally following a nextLink continuation URL.",
      method: "GET",
      path: ENDPOINT_SERVICES_PATH,
      operationId: "AvailableEndpointServices_List",
      inputSchema: listAvailableEndpointServicesSchema,
      handler: (input) =>
        run(
          listAvailableEndpointServicesSchema,
          input,
          async (parsed): Promise<EndpointServicesListResult> =>
            parsed.nextLink === undefined
              ? client.listAvailableEndpointServices(parsed.subscriptionId, parsed.location)
              : client.listAvailableEndpointServicesNextPage(parsed.nextLink)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkEndpointServiceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkEndpointServiceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkEndpointServiceClient());
