import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdminOverview,
  type ClientOptions,
  type LocationsList,
  type OperationList,
  type OperationResultList,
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

/** Semantic MCP server exposing every operation of the Network Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-network-2015-06-15-swagger";
const SERVER_VERSION = "2015.6.15";

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version, e.g. 2015-06-15");

const odataFields = {
  filter: z.string().optional().describe("OData $filter expression"),
  top: z.string().optional().describe("OData $top page size"),
  skip: z.string().optional().describe("OData $skip offset"),
  orderBy: z.string().optional().describe("OData $orderBy expression"),
  inlineCount: z.string().optional().describe("OData $inlineCount value"),
};

const listSchema = z
  .object({
    apiVersion: apiVersionSchema,
    ...odataFields,
  })
  .strict();

const locationSchema = z
  .object({
    location: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9._-]+$/)
      .describe("Location of the resource, e.g. westus"),
    apiVersion: apiVersionSchema,
    ...odataFields,
  })
  .strict();

const resourceProviderStateSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9._-]+$/)
      .optional()
      .describe("Azure subscription id; falls back to the client default"),
    apiVersion: apiVersionSchema,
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
      name: "on_prem_locations_list",
      description:
        "Returns the list of supported locations from GET /providers/Microsoft.Network.Admin/locations.",
      method: "GET",
      path: "/providers/Microsoft.Network.Admin/locations",
      operationId: "OnPremLocations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LocationsList> =>
          client.onPremLocationsList(parsed)
        ),
    },
    {
      name: "locations_operation_results_list",
      description:
        "Returns the list of operation results for a location from GET /providers/Microsoft.Network.Admin/locations/{location}/operationResults.",
      method: "GET",
      path: "/providers/Microsoft.Network.Admin/locations/{location}/operationResults",
      operationId: "LocationsOperationResults_List",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<OperationResultList> =>
          client.locationsOperationResultsList(parsed)
        ),
    },
    {
      name: "locations_operations_list",
      description:
        "Returns the list of supported REST operations for a location from GET /providers/Microsoft.Network.Admin/locations/{location}/operations.",
      method: "GET",
      path: "/providers/Microsoft.Network.Admin/locations/{location}/operations",
      operationId: "LocationsOperations_List",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<OperationList> =>
          client.locationsOperationsList(parsed)
        ),
    },
    {
      name: "operations_list",
      description:
        "Returns the list of supported REST operations from GET /providers/Microsoft.Network.Admin/operations.",
      method: "GET",
      path: "/providers/Microsoft.Network.Admin/operations",
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OperationList> => client.operationsList(parsed)),
    },
    {
      name: "resource_provider_state_get",
      description:
        "Gets an overview of the state of the network resource provider from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network.Admin/adminOverview",
      operationId: "ResourceProviderState_Get",
      inputSchema: resourceProviderStateSchema,
      handler: (input) =>
        run(resourceProviderStateSchema, input, async (parsed): Promise<AdminOverview> =>
          client.resourceProviderStateGet(parsed)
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" })
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new OrchidClient({ subscriptionId: "00000000-0000-0000-0000-000000000000" })
);

export type { ClientOptions };
