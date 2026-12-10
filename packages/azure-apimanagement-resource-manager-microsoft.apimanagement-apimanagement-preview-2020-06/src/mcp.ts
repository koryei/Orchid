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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .optional()
      .describe("Azure subscription id; defaults to the client subscription"),
  })
  .strict();

const deletedServiceSchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the soft-deleted service, e.g. westus"),
    serviceName: z.string().min(1).describe("Name of the soft-deleted API Management service"),
  })
  .strict();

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
        "List every soft-deleted API Management service available for undelete in a subscription (GET .../deletedservices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices",
      operationId: "DeletedServices_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<DeletedServicesCollection> =>
          client.listDeletedServices({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "get_deleted_service_by_name",
      description:
        "Get one soft-deleted API Management service by location and name (GET .../locations/{location}/deletedservices/{serviceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      operationId: "DeletedServices_GetByName",
      inputSchema: deletedServiceSchema,
      handler: (input) =>
        run(deletedServiceSchema, input, async (parsed): Promise<DeletedServiceContract> =>
          client.getDeletedServiceByName({ location: parsed.location, serviceName: parsed.serviceName })
        ),
    },
    {
      name: "purge_deleted_service",
      description:
        "Purge a soft-deleted API Management service with no option to undelete (DELETE .../locations/{location}/deletedservices/{serviceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}",
      operationId: "DeletedServices_Purge",
      inputSchema: deletedServiceSchema,
      handler: (input) =>
        run(deletedServiceSchema, input, async (parsed): Promise<DeletedServiceContract | undefined> =>
          client.purgeDeletedService({ location: parsed.location, serviceName: parsed.serviceName })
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
