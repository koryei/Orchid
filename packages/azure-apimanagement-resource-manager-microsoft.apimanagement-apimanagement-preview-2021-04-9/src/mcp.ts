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

/** Semantic MCP server exposing every operation of the Azure API Management Network Status API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-9";
const SERVER_VERSION = "2021-04-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus";
const LOCATION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus";

const segment = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(90)
    .regex(/^[A-Za-z0-9._-]+$/, `Invalid ${label}`)
    .describe(`Azure ${label}`);

const serviceScopeSchema = z
  .object({
    subscriptionId: segment("subscriptionId"),
    resourceGroupName: segment("resourceGroupName"),
    serviceName: segment("serviceName"),
  })
  .strict();

const locationScopeSchema = z
  .object({
    subscriptionId: segment("subscriptionId"),
    resourceGroupName: segment("resourceGroupName"),
    serviceName: segment("serviceName"),
    locationName: segment("locationName"),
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
        "Gets the connectivity status to the external resources on which the API Management service depends from inside the Cloud Service, plus the DNS servers visible to it, for every region the service is deployed in.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "NetworkStatus_ListByService",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed): Promise<NetworkStatusContractByLocation[]> =>
          client.listNetworkStatusByService(parsed)
        ),
    },
    {
      name: "network_status_list_by_location",
      description:
        "Gets the connectivity status to the external resources on which the API Management service depends from inside the Cloud Service, plus the DNS servers visible to it, for a single location.",
      method: "GET",
      path: LOCATION_PATH,
      operationId: "NetworkStatus_ListByLocation",
      inputSchema: locationScopeSchema,
      handler: (input) =>
        run(locationScopeSchema, input, async (parsed): Promise<NetworkStatusContract> =>
          client.listNetworkStatusByLocation(parsed)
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

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
