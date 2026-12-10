import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableEndpointServicesListParams,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Network Endpoint Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-endpointservice-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const ENDPOINT_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/virtualNetworkAvailableEndpointServices";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const locationSchema = z
  .string()
  .min(1)
  .describe("The location to check available endpoint services, e.g. westus");

const availableEndpointServicesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const availableEndpointServicesListAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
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

function toParams(parsed: {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}): AvailableEndpointServicesListParams {
  const params: AvailableEndpointServicesListParams = {
    subscriptionId: parsed.subscriptionId,
    location: parsed.location,
  };
  if (parsed.apiVersion !== undefined) {
    return { ...params, apiVersion: parsed.apiVersion };
  }
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "available_endpoint_services_list",
      description:
        "Lists what values of endpoint services are available for use in a region from GET " +
        `${ENDPOINT_SERVICES_PATH}.`,
      method: "GET",
      path: ENDPOINT_SERVICES_PATH,
      operationId: "AvailableEndpointServices_List",
      inputSchema: availableEndpointServicesListSchema,
      handler: (input) =>
        run(
          availableEndpointServicesListSchema,
          input,
          async (parsed): Promise<EndpointServicesListResult> =>
            client.availableEndpointServicesList(toParams(parsed))
        ),
    },
    {
      name: "available_endpoint_services_list_all",
      description:
        "Lists every available endpoint service in a region, following `nextLink` pagination of GET " +
        `${ENDPOINT_SERVICES_PATH}.`,
      method: "GET",
      path: ENDPOINT_SERVICES_PATH,
      operationId: "AvailableEndpointServices_List",
      inputSchema: availableEndpointServicesListAllSchema,
      handler: (input) =>
        run(
          availableEndpointServicesListAllSchema,
          input,
          async (parsed): Promise<EndpointServiceResult[]> =>
            client.availableEndpointServicesListAll(toParams(parsed))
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
