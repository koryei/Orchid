import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeletedServiceContract,
  type DeletedServicesCollection,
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

/** Semantic MCP server exposing every operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-4";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The ID of the target subscription, e.g. 00000000-0000-0000-0000-000000000000");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Override of the Azure API version query parameter (default 2022-09-01-preview)");
const location = z.string().min(1).describe("The location of the deleted API Management service");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the deleted API Management service resource");

const listSchema = z.object({ subscriptionId, apiVersion }).strict();
const getSchema = z.object({ subscriptionId, location, serviceName, apiVersion }).strict();
const purgeSchema = z.object({ subscriptionId, location, serviceName, apiVersion }).strict();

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
      name: "list_deleted_services",
      description:
        "Lists all soft-deleted API Management services available for undelete in a subscription (GET deletedservices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
      operationId: "DeletedServices_ListBySubscription",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeletedServicesCollection> =>
          client.listDeletedServices({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_deleted_service_by_name",
      description:
        "Gets one soft-deleted API Management service by name and location (GET deletedservices/{serviceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      operationId: "DeletedServices_GetByName",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DeletedServiceContract> =>
          client.getDeletedServiceByName({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "purge_deleted_service",
      description:
        "Purges a soft-deleted API Management service, deleting it permanently (DELETE deletedservices/{serviceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      operationId: "DeletedServices_Purge",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, async (parsed): Promise<DeletedServiceContract> =>
          client.purgeDeletedService({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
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
