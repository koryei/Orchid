import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  UPDATE_LOCATIONS_PATH,
  UPDATE_LOCATION_PATH,
  type ClientOptions,
  type UpdateLocation,
  type UpdateLocationList,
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

/** Semantic MCP server exposing every operation of the update locations provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-updatelocations-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupNameField = z.string().min(1).describe("Resource group name.");
const updateLocationField = z.string().min(1).describe("The name of the update location.");
const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2016-05-01");

const updateLocationsListSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const updateLocationsGetSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    updateLocation: updateLocationField,
    apiVersion: apiVersionField,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      name: "update_locations_list",
      description:
        "Get the list of update locations of a resource group from " + `GET ${UPDATE_LOCATIONS_PATH}.`,
      method: "GET",
      path: UPDATE_LOCATIONS_PATH,
      operationId: "UpdateLocations_List",
      inputSchema: updateLocationsListSchema,
      handler: (input) =>
        run(
          updateLocationsListSchema,
          input,
          (parsed): Promise<UpdateLocationList> =>
            client.updateLocationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "update_locations_get",
      description:
        "Get an update location based on name from " + `GET ${UPDATE_LOCATION_PATH}.`,
      method: "GET",
      path: UPDATE_LOCATION_PATH,
      operationId: "UpdateLocations_Get",
      inputSchema: updateLocationsGetSchema,
      handler: (input) =>
        run(
          updateLocationsGetSchema,
          input,
          (parsed): Promise<UpdateLocation> =>
            client.updateLocationsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              updateLocation: parsed.updateLocation,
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
