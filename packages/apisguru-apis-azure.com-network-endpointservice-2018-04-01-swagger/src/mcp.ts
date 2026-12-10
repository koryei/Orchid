import { z } from "zod";
import {
  ApiError,
  AVAILABLE_ENDPOINT_SERVICES_PATH,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure endpoint service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-endpointservice-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const safePathSegment = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => value !== "." && value !== "..", "Path segment must not be a dot segment")
  .refine((value) => !/[/\\]/.test(value), "Path segment must not contain slashes")
  .refine((value) => !/[\r\n]/.test(value), "Path segment must not contain CRLF");

const availableEndpointServicesSchema = z
  .object({
    subscriptionId: safePathSegment.describe(
      "The subscription credentials which uniquely identify the Microsoft Azure subscription."
    ),
    location: safePathSegment.describe("The location to check available endpoint services, e.g. westus."),
    apiVersion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/, "Must look like 2018-04-01")
      .optional()
      .describe("Client API version. Defaults to 2018-04-01."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "available_endpoint_services_list",
      description:
        "List what values of endpoint services are available for use in a location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices.",
      method: "GET",
      path: AVAILABLE_ENDPOINT_SERVICES_PATH,
      operationId: "AvailableEndpointServices_List",
      inputSchema: availableEndpointServicesSchema,
      handler: (input) =>
        run(
          availableEndpointServicesSchema,
          input,
          async (parsed): Promise<EndpointServicesListResult> =>
            client.availableEndpointServicesList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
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
