import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ResourceHealth,
  type ResourceHealthList,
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

/** Semantic MCP server exposing every operation of the Resource Health API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-resourcehealth-2016-05-01-swagger";
const SERVER_VERSION = "2016.5.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/serviceHealths/{serviceRegistrationId}/resourceHealths";
const ITEM_PATH = `${COLLECTION_PATH}/{resourceRegistrationId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription credentials that uniquely identify the Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The name of the resource group.");
const locationSchema = z.string().min(1).optional().describe("Name of the region.");
const serviceRegistrationIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Service registration ID.");
const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version, e.g. 2016-05-01");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const resourceHealthsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    serviceRegistrationId: serviceRegistrationIdSchema,
    apiVersion: apiVersionSchema,
    filter: filterSchema,
  })
  .strict();

const resourceHealthsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    serviceRegistrationId: serviceRegistrationIdSchema,
    resourceRegistrationId: z.string().min(1).describe("Resource registration ID."),
    apiVersion: apiVersionSchema,
    filter: filterSchema,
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
      name: "resource_healths_list",
      description: `Returns a list of each resource's health under a service via GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ResourceHealths_List",
      inputSchema: resourceHealthsListSchema,
      handler: (input) =>
        run(resourceHealthsListSchema, input, async (parsed): Promise<ResourceHealthList> =>
          client.resourceHealthsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            serviceRegistrationId: parsed.serviceRegistrationId,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "resource_healths_get",
      description: `Returns the requested health information about a resource via GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "ResourceHealths_Get",
      inputSchema: resourceHealthsGetSchema,
      handler: (input) =>
        run(resourceHealthsGetSchema, input, async (parsed): Promise<ResourceHealth> =>
          client.resourceHealthsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            serviceRegistrationId: parsed.serviceRegistrationId,
            resourceRegistrationId: parsed.resourceRegistrationId,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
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
