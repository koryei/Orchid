import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-8";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus";
const LOCATION_PATH = `${SERVICE_PATH.replace(/\/networkstatus$/, "")}/locations/{locationName}/networkstatus`;

const subscriptionId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "invalid subscription id")
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/, "invalid resource group name")
  .describe("Name of the resource group holding the API Management instance");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("Name of the API Management service instance");

const serviceSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName })
  .strict()
  .describe(
    "Scope identifying an API Management service; returns connectivity status for every region"
  );

const locationSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    locationName: z
      .string()
      .min(1)
      .max(60)
      .describe("Azure region name, e.g. westeurope"),
  })
  .strict()
  .describe(
    "Scope identifying an API Management service and one location; returns DNS servers and connectivity status"
  );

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
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "network_status_list_by_service",
      description:
        "Gets the connectivity status to the external resources on which the API Management service depends, plus the DNS servers visible to the deployment, for every region in which the service is deployed (NetworkStatus_ListByService).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "NetworkStatus_ListByService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(
          serviceSchema,
          input,
          async (parsed): Promise<NetworkStatusContractByLocation[]> =>
            client.listNetworkStatusByService({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            })
        ),
    },
    {
      name: "network_status_list_by_location",
      description:
        "Gets the connectivity status to the external resources on which the API Management service depends, plus the DNS servers visible to the deployment, for a single location of the service (NetworkStatus_ListByLocation).",
      method: "GET",
      path: LOCATION_PATH,
      operationId: "NetworkStatus_ListByLocation",
      inputSchema: locationSchema,
      handler: (input) =>
        run(
          locationSchema,
          input,
          async (parsed): Promise<NetworkStatusContract> =>
            client.listNetworkStatusByLocation({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              locationName: parsed.locationName,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
