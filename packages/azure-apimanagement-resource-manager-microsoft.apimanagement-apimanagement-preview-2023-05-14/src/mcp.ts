import { z } from "zod";
import { ApiError, ApiManagementClient, SDK_ENDPOINTS, createClient, type SdkConfig } from "./client";

export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

const serviceScope = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const listByServiceSchema = z.object(serviceScope).strict();

const listByLocationSchema = z
  .object({
    ...serviceScope,
    locationName: z.string().min(1).describe("Azure region of the deployment"),
  })
  .strict();

export type ListByServiceInput = z.infer<typeof listByServiceSchema>;
export type ListByLocationInput = z.infer<typeof listByLocationSchema>;

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function operation(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function bindTool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  operationId: string;
  inputSchema: Schema;
  run: (client: ApiManagementClient, input: z.output<Schema>) => Promise<unknown>;
  client: ApiManagementClient;
}): McpTool {
  const op = operation(config.operationId);
  return {
    name: config.name,
    description: config.description,
    method: op.method,
    path: op.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await config.run(config.client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds the semantic MCP tool catalogue bound to a client. */
export function buildTools(client: ApiManagementClient): McpTool[] {
  return [
    bindTool({
      name: "network_status_list_by_service",
      description:
        "List the connectivity status of every region a service is deployed in, including the DNS servers visible to the deployment.",
      operationId: "NetworkStatus_ListByService",
      inputSchema: listByServiceSchema,
      client,
      run: (c, input) => c.listByService(input),
    }),
    bindTool({
      name: "network_status_list_by_location",
      description:
        "Get the connectivity status and DNS servers for one location of an API Management service deployment.",
      operationId: "NetworkStatus_ListByLocation",
      inputSchema: listByLocationSchema,
      client,
      run: (c, input) => c.listByLocation(input),
    }),
  ];
}

export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Creates a semantic MCP server for the API Management network status API. */
export function createMcpServer(config: SdkConfig): McpServer {
  const tools = buildTools(createClient(config));
  return {
    name: "azure-apimanagement-network-status",
    version: "2023-05-01-preview",
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Default catalogue targeting the Azure management endpoint. */
export const MCP_TOOLS: McpTool[] = buildTools(createClient({ baseUrl: "https://management.azure.com" }));
