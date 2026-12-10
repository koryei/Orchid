import { z } from "zod";
import {
  LOCATIONS_PATH,
  LOCATION_PATH,
  OPERATIONS_STATUS_PATH,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Location,
  type LocationList,
  type OperationsStatus,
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

/** Semantic MCP server exposing every operation of the location API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-location-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "Subscription credentials which uniquely identify the Microsoft Azure subscription, " +
      "for example 8ab2551d-41e5-489b-9273-1cdf1cbc7dc6"
  );

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version, defaults to 2015-11-01");

const locationNameSchema = z
  .string()
  .min(1)
  .describe("The AzureStack location, for example local");

const locationBodySchema = z
  .object({
    displayName: z.string().optional().describe("Display name of the location."),
    id: z.string().optional().describe("Location identifier."),
    latitude: z.string().optional().describe("Latitude of the location."),
    longitude: z.string().optional().describe("Longitude of the location."),
    name: z.string().optional().describe("Location name."),
  })
  .strict()
  .describe("Contains information about a geographical location.");

const locationsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationsCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationNameSchema,
    body: locationBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsStatusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationNameSchema,
    operationsStatusName: z
      .string()
      .min(1)
      .describe("The operation status name, for example subname"),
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
      name: "locations_list",
      description: `Get a list of all AzureStack location from GET ${LOCATIONS_PATH}.`,
      method: "GET",
      path: LOCATIONS_PATH,
      operationId: "Locations_List",
      inputSchema: locationsListSchema,
      handler: (input) =>
        run(locationsListSchema, input, (parsed): Promise<LocationList> =>
          client.locationsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "locations_get",
      description: `Get the specified location from GET ${LOCATION_PATH}.`,
      method: "GET",
      path: LOCATION_PATH,
      operationId: "Locations_Get",
      inputSchema: locationsGetSchema,
      handler: (input) =>
        run(locationsGetSchema, input, (parsed): Promise<Location> =>
          client.locationsGet({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "locations_create_or_update",
      description: `Updates the specified location with PUT ${LOCATION_PATH}.`,
      method: "PUT",
      path: LOCATION_PATH,
      operationId: "Locations_CreateOrUpdate",
      inputSchema: locationsCreateOrUpdateSchema,
      handler: (input) =>
        run(locationsCreateOrUpdateSchema, input, (parsed): Promise<Location> =>
          client.locationsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "locations_get_operations_status",
      description:
        `Get the operation status from GET ${OPERATIONS_STATUS_PATH}.`,
      method: "GET",
      path: OPERATIONS_STATUS_PATH,
      operationId: "Locations_GetOperationsStatus",
      inputSchema: operationsStatusSchema,
      handler: (input) =>
        run(operationsStatusSchema, input, (parsed): Promise<OperationsStatus> =>
          client.locationsGetOperationsStatus({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            operationsStatusName: parsed.operationsStatusName,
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
