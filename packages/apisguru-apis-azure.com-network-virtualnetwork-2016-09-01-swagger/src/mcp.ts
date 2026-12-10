import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Virtual Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(queryValueSchema).optional();
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]).optional();
const headersSchema = z.record(z.string()).optional();

/** Shared strict input schema for operations without path placeholders. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: z.record(z.string().min(1)).optional().describe("Values for {placeholder} segments of the operation path"),
    query: querySchema.describe("Query-string parameters such as $expand or ipAddress"),
    body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headersSchema.describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

interface OperationDefinition {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
}

const OPERATIONS: readonly OperationDefinition[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_ListAll",
    description: "Gets all virtual networks in a subscription.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    operationId: "VirtualNetworks_List",
    description: "Gets all virtual networks in a resource group.",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Delete",
    description: "Deletes the specified virtual network.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_Get",
    description: "Gets the specified virtual network by resource group.",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}",
    operationId: "VirtualNetworks_CreateOrUpdate",
    description: "Creates or updates a virtual network in the specified resource group.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/CheckIPAddressAvailability",
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
    description: "Checks whether a private IP address is available for use.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets",
    operationId: "Subnets_List",
    description: "Gets all subnets in a virtual network.",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Delete",
    description: "Deletes the specified subnet.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_Get",
    description: "Gets the specified subnet by virtual network and resource group.",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}",
    operationId: "Subnets_CreateOrUpdate",
    description: "Creates or updates a subnet in the specified virtual network.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings",
    operationId: "VirtualNetworkPeerings_List",
    description: "Gets all virtual network peerings in a virtual network.",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Delete",
    description: "Deletes the specified virtual network peering.",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_Get",
    description: "Gets the specified virtual network peering.",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/virtualNetworkPeerings/{virtualNetworkPeeringName}",
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
    description: "Creates or updates a peering in the specified virtual network.",
  },
];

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

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function buildInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] =
      name === "subscriptionId"
        ? z.string().min(1).optional().describe("Defaults to the client subscription id")
        : z.string().min(1).describe(`{${name}} path parameter`);
  }
  return z
    .object({
      pathParams: z.object(shape).strict().optional().describe("Values for {placeholder} segments of the operation path"),
      query: querySchema.describe("Query-string parameters such as $expand or ipAddress"),
      body: bodySchema.describe("JSON request body for PUT, POST and PATCH operations"),
      headers: headersSchema.describe("Extra HTTP headers for this call"),
    })
    .strict();
}

function toPathParams(input: { pathParams?: Record<string, string> }): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    out[key] = value;
  }
  return out;
}

function toQuery(input: { query?: Record<string, string | number | boolean> }): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => {
    const inputSchema = buildInputSchema(operation.path);
    return {
      name: sanitizeName(operation.operationId),
      description: `${operation.description} (${operation.method} ${operation.path})`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as ToolInput;
        try {
          const result = await client.call(operation.method, operation.path, toPathParams(data), {
            query: toQuery(data),
            body: data.body,
            headers: data.headers,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
