import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeletedServiceContract,
  type DeletedServicesCollection,
  type PurgeResult,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-2";
const SERVER_VERSION = "2021-01-01-preview";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription identifier (GUID) that owns the deleted service");

const locationSchema = z
  .string()
  .min(1)
  .describe("Azure region of the soft-deleted API Management service, e.g. westus");

const serviceNameSchema = z
  .string()
  .min(1)
  .describe("Name of the soft-deleted API Management service instance");

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    serviceName: serviceNameSchema,
  })
  .strict();

const purgeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    serviceName: serviceNameSchema,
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
      name: "deleted_services_list_by_subscription",
      description:
        "Lists all soft-deleted API Management services available for undelete for a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
      operationId: "DeletedServices_ListBySubscription",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeletedServicesCollection> =>
          client.listDeletedServices(parsed.subscriptionId)
        ),
    },
    {
      name: "deleted_services_get_by_name",
      description:
        "Gets a soft-deleted API Management service by name and location (GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      operationId: "DeletedServices_GetByName",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DeletedServiceContract> =>
          client.getDeletedService(parsed.subscriptionId, parsed.location, parsed.serviceName)
        ),
    },
    {
      name: "deleted_services_purge",
      description:
        "Purges a soft-deleted API Management service, deleting it with no option to undelete (DELETE /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}). Long-running operation.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      operationId: "DeletedServices_Purge",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, async (parsed): Promise<PurgeResult> =>
          client.purgeDeletedService(parsed.subscriptionId, parsed.location, parsed.serviceName)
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
