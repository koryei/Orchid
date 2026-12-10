import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkStatusContract,
  type NetworkStatusContractByLocation,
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

/** Semantic MCP server exposing every operation of the Network Status API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-11";
const SERVER_VERSION = "0.0.1";

const PATH_LIST_BY_SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus";
const PATH_LIST_BY_LOCATION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus";

const servicePathSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to client config)"),
    resourceGroupName: z.string().min(1).optional().describe("Azure resource group name (defaults to client config)"),
    serviceName: z.string().min(1).optional().describe("API Management service name (defaults to client config)"),
    apiVersion: z.string().min(1).optional().describe("API version, e.g. 2022-04-01-preview"),
  })
  .strict();

const listByServiceSchema = servicePathSchema;

const listByLocationSchema = servicePathSchema
  .extend({
    locationName: z.string().min(1).describe("Azure region name, e.g. westus"),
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
      name: "network_status_list_by_service",
      description:
        "Gets the connectivity status to the external resources the API Management service depends on, for every region the service is deployed in, plus the DNS servers visible to the deployment. Maps to GET NetworkStatus_ListByService.",
      method: "GET",
      path: PATH_LIST_BY_SERVICE,
      operationId: "NetworkStatus_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<NetworkStatusContractByLocation[]> =>
            client.networkStatusListByService({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "network_status_list_by_location",
      description:
        "Gets the connectivity status and DNS servers visible to the API Management service for one Azure location. Maps to GET NetworkStatus_ListByLocation.",
      method: "GET",
      path: PATH_LIST_BY_LOCATION,
      operationId: "NetworkStatus_ListByLocation",
      inputSchema: listByLocationSchema,
      handler: (input) =>
        run(
          listByLocationSchema,
          input,
          async (parsed): Promise<NetworkStatusContract> =>
            client.networkStatusListByLocation({
              locationName: parsed.locationName,
              subscriptionId: parsed.subscriptionId,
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Options accepted by {@link createDefaultMcpServer}. */
export type McpServerOptions = ClientOptions;

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
